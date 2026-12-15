"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { normalizeInstagram, normalizePhone } from "@/lib/contacts";
import { hit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyTurnstile } from "@/lib/turnstile";
import { notifyNewInquiry } from "@/lib/inquiry-notify";
import { MARKETING_CONSENT_VERSION, PRIVACY_NOTICE_VERSION } from "@/content/privacy";
import {
  FORM_DAYS,
  FORM_PARTS,
  LIMITS,
  type FormDay,
  type FormPart,
  type PublicInquiryState,
} from "@/lib/public-inquiry";

// Server Action публічної форми заявки (leoluxe.pl/<мова>/zapis).
//
// Порядок перевірок (дешеві — першими, база — останньою):
//   1. Пастка для ботів (приховане поле «website»): заповнене → вдаємо успіх, нічого не пишемо.
//   2. Перевірка й нормалізація полів (телефон → E.164, Instagram → https://www.instagram.com/<нік>).
//   3. Rate limit за IP: 5 заявок / 10 хв з однієї адреси і 60 / год на всю форму (лише валідні відправки).
//   4. Cloudflare Turnstile (без ключів — лише в розробці пропускається).
//   5. submit_inquiry (secret key = service_role) — атомарно, ідемпотентно за ключем із браузера.
//   6. Telegram-картка Ірині — лише якщо is_new = true, ПІСЛЯ відповіді клієнтці (after):
//      клієнтка не чекає на Telegram, а збій Telegram не скасовує прийняту заявку.
//
// Дані клієнтки НЕ пишемо в лог — лише коди помилок. IP — лише в пам'яті rate limit.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Бажаний час зберігаємо текстом українською — так його читає Ірина (застосунок і Telegram)
const DAY_UK: Record<FormDay, string> = {
  mon: "пн", tue: "вт", wed: "ср", thu: "чт", fri: "пт", sat: "сб",
};
const PART_UK: Record<FormPart, string> = {
  morning: "ранок (10–13)", afternoon: "день (13–17)", evening: "вечір (17–21)",
};

function text(formData: FormData, name: string, max: number): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function picked<T extends string>(formData: FormData, name: string, allowed: readonly T[]): T[] {
  const values = formData.getAll(name).filter((v): v is T => allowed.includes(v as T));
  return allowed.filter((a) => values.includes(a)); // порядок — як у списку, без повторів
}

function preferredTimeNote(days: FormDay[], parts: FormPart[]): string | undefined {
  const pieces: string[] = [];
  if (days.length) pieces.push(days.map((d) => DAY_UK[d]).join(", "));
  if (parts.length) pieces.push(parts.map((p) => PART_UK[p]).join(", "));
  return pieces.length ? pieces.join(" · ") : undefined;
}

// IP відвідувачки: Caddy (reverse_proxy) ставить X-Forwarded-For з реальною адресою клієнта.
// Локально заголовка немає — тоді «local».
async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

const OK: PublicInquiryState = { ok: true, errors: {}, formError: null };

export async function submitPublicInquiry(
  _prev: PublicInquiryState,
  formData: FormData,
): Promise<PublicInquiryState> {
  // 1. Пастка: людина цього поля не бачить і не заповнює
  if (text(formData, "website", 200)) return OK;

  // 2. Поля
  const locale = text(formData, "locale", 5);
  const key = text(formData, "idempotency_key", 36);
  const name = text(formData, "name", LIMITS.name + 1);
  const phoneRaw = text(formData, "phone", 40);
  const instagramRaw = text(formData, "instagram", LIMITS.instagram);
  const message = text(formData, "message", LIMITS.message + 1);
  const serviceId = text(formData, "service_id", 36);
  const consent = formData.get("consent") === "on";
  const marketing = formData.get("marketing") === "on";

  if (!hasLocale(routing.locales, locale) || !UUID.test(key) || (serviceId && !UUID.test(serviceId))) {
    // Підроблений запит (у справжній формі так не буває)
    return { ok: false, errors: {}, formError: "server" };
  }

  const errors: PublicInquiryState["errors"] = {};
  if (!name || name.length > LIMITS.name) errors.name = true;
  const phone = normalizePhone(phoneRaw);
  if (!phone.ok) errors.phone = true;
  const instagram = instagramRaw ? normalizeInstagram(instagramRaw) : null;
  if (instagram && !instagram.ok) errors.instagram = true;
  if (message.length > LIMITS.message) errors.message = true;
  if (!consent) errors.consent = true;
  if (Object.keys(errors).length > 0 || !phone.ok) {
    return { ok: false, errors, formError: null };
  }

  // 3. Rate limit — ПІСЛЯ перевірки полів: одруківки клієнтки не «з'їдають» спроби,
  //    рахуються лише ті відправки, що дійшли б до бази
  const ip = await clientIp();
  if (!hit(`ip:${ip}`, { limit: 5, windowMs: 10 * 60_000 }) || !hit("global", { limit: 60, windowMs: 60 * 60_000 })) {
    return { ok: false, errors: {}, formError: "rate_limited" };
  }

  // 4. Cloudflare Turnstile (src/lib/turnstile.ts). Токен одноразовий: після будь-якої
  //    невдалої відповіді форма сама бере новий (turnstile.reset у браузері).
  const captcha = await verifyTurnstile(text(formData, "turnstile_token", 2049), ip);
  if (captcha !== "ok") {
    return { ok: false, errors: {}, formError: captcha === "failed" ? "captcha" : "server" };
  }

  // 5. База
  const days = picked(formData, "days", FORM_DAYS);
  const parts = picked(formData, "parts", FORM_PARTS);
  const timeNote = preferredTimeNote(days, parts);
  const utm = {
    source: text(formData, "utm_source", LIMITS.utm) || undefined,
    medium: text(formData, "utm_medium", LIMITS.utm) || undefined,
    campaign: text(formData, "utm_campaign", LIMITS.utm) || undefined,
  };

  const { data, error } = await createAdminClient().rpc("submit_inquiry", {
    p_idempotency_key: key,
    p_first_name: name,
    p_phone: phone.channel.value_normalized,
    p_language: locale,
    p_privacy_notice_version: PRIVACY_NOTICE_VERSION,
    p_service_id: serviceId || undefined,
    p_preferred_time_note: timeNote,
    p_message: message || undefined,
    p_instagram_url: instagram?.ok ? instagram.channel.value_normalized : undefined,
    p_marketing_consent: marketing,
    p_consent_text_version: marketing ? MARKETING_CONSENT_VERSION : undefined,
    p_utm_source: utm.source,
    p_utm_medium: utm.medium,
    p_utm_campaign: utm.campaign,
  });

  if (error) {
    // error.message у 22023 — назва поля, без даних клієнтки
    console.error("submit_inquiry failed", error.code, error.code === "22023" ? error.message : "");
    return { ok: false, errors: {}, formError: "server" };
  }

  const row = data?.[0];
  if (!row) {
    console.error("submit_inquiry returned no row");
    return { ok: false, errors: {}, formError: "server" };
  }

  // 6. Telegram — лише нова заявка (is_new = false: повтор того самого ключа, Ірина вже знає)
  if (row.is_new) {
    const card = {
      inquiryId: row.inquiry_id,
      clientId: row.client_id,
      name,
      phoneDisplay: phone.channel.value_display,
      language: locale,
      serviceId: serviceId || undefined,
      preferredTime: timeNote,
      message: message || undefined,
      instagram: instagram?.ok
        ? { display: instagram.channel.value_display, url: instagram.channel.value_normalized }
        : undefined,
      utm,
    };
    after(() =>
      notifyNewInquiry(card).catch((e: unknown) =>
        console.error("notifyNewInquiry crashed", e instanceof Error ? e.name : "unknown"),
      ),
    );
  }

  return OK;
}
