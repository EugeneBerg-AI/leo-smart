"use server";

import { hasLocale } from "next-intl";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getStaffForAction } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeFacebook,
  normalizeInstagram,
  normalizePhone,
  type NormalizedChannel,
} from "@/lib/contacts";
import { LANGS, isManualSource, type ClientLang } from "@/lib/inquiry";

// Server Action збереження клієнтки (створення й редагування).
//
// Кроки: перевірка полів → нормалізація контактів → перевірка дубліката
// (телефон / посилання; якщо знайдено і Ірина ще не підтвердила — повертаємо попередження)
// → RPC create_client / update_client (атомарно) → перехід у картку.
//
// У стан форми НЕ кладемо персональних даних (dev-лог Next 16 друкує стан Server Action):
// лише коди помилок і id схожих клієнток.

export type FieldError = "required" | "invalid";
export type ClientFormState = {
  errors: Partial<Record<"firstName" | "phone" | "instagram" | "facebook", FieldError>>;
  formError: "save_failed" | null;
  duplicates: { clientId: string; channelType: "phone" | "instagram_profile_url" | "facebook_profile_url" }[];
};

const MANUAL_TYPES = ["phone", "instagram_profile_url", "facebook_profile_url"] as const;

function text(formData: FormData, key: string, max: number): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

function pickLocale(value: FormDataEntryValue | null) {
  const raw = typeof value === "string" ? value : "";
  return hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function saveClient(_prev: ClientFormState, formData: FormData): Promise<ClientFormState> {
  if (!(await getStaffForAction())) {
    return { errors: {}, formError: "save_failed", duplicates: [] };
  }

  const locale = pickLocale(formData.get("locale"));
  const rawId = text(formData, "clientId", 36);
  const clientId = UUID.test(rawId) ? rawId : null; // null = нова клієнтка
  const confirmDuplicate = formData.get("confirmDuplicate") === "1";

  const firstName = text(formData, "firstName", 100);
  const lastName = text(formData, "lastName", 100);
  const note = text(formData, "note", 4000);
  const langRaw = text(formData, "language", 2);
  const language = (LANGS as string[]).includes(langRaw) ? (langRaw as ClientLang) : undefined;

  // --- контакти: порожнє поле — немає контакту; заповнене, але нерозпізнане — помилка
  const errors: ClientFormState["errors"] = {};
  if (!firstName) errors.firstName = "required";

  const channels: NormalizedChannel[] = [];
  const contactFields = [
    ["phone", normalizePhone],
    ["instagram", normalizeInstagram],
    ["facebook", normalizeFacebook],
  ] as const;
  for (const [field, normalize] of contactFields) {
    const value = text(formData, field, 500);
    if (!value) continue;
    const result = normalize(value);
    if (result.ok) channels.push(result.channel);
    else errors[field] = "invalid";
  }

  if (Object.keys(errors).length) {
    return { errors, formError: null, duplicates: [] };
  }

  const supabase = await createClient();

  // --- при редагуванні зберігаємо контакти, яких форма не показує
  //     (другий телефон, email) — форма редагує лише основний контакт кожного типу
  type ChannelInput = { channel_type: string; value_normalized: string; value_display: string };
  let channelsToSave: ChannelInput[] = channels;
  if (clientId) {
    const { data: existing, error } = await supabase
      .from("client_channels")
      .select("channel_type, value_normalized, value_display, is_primary")
      .eq("client_id", clientId)
      .in("channel_type", ["phone", "email", "instagram_profile_url", "facebook_profile_url"]);
    if (error) {
      console.error("saveClient: channels read failed", error.code);
      return { errors: {}, formError: "save_failed", duplicates: [] };
    }
    const kept = existing
      .filter((c) => c.channel_type === "email" || !c.is_primary)
      .filter((c) => !channels.some((n) => n.channel_type === c.channel_type && n.value_normalized === c.value_normalized))
      .map(({ channel_type, value_normalized, value_display }) => ({ channel_type, value_normalized, value_display }));
    // форма — першою, тому її значення стає «основним» свого типу
    channelsToSave = [...channels, ...kept];
  }

  // --- можливий дублікат (лише точний збіг телефону / посилання, ім'я не порівнюємо)
  if (!confirmDuplicate && channels.length) {
    const { data: matches, error } = await supabase.rpc("find_possible_duplicates", {
      p_phones: channels.filter((c) => c.channel_type === "phone").map((c) => c.value_normalized),
      p_urls: channels.filter((c) => c.channel_type !== "phone").map((c) => c.value_normalized),
      p_exclude_client: clientId ?? undefined,
    });
    if (error) {
      console.error("saveClient: duplicate check failed", error.code);
      return { errors: {}, formError: "save_failed", duplicates: [] };
    }
    const duplicates = matches
      .filter((m): m is typeof m & { channel_type: (typeof MANUAL_TYPES)[number] } =>
        (MANUAL_TYPES as readonly string[]).includes(m.channel_type),
      )
      .map((m) => ({ clientId: m.client_id, channelType: m.channel_type }));
    if (duplicates.length) {
      return { errors: {}, formError: null, duplicates };
    }
  }

  // --- збереження
  let savedId: string;
  if (clientId) {
    const { error } = await supabase.rpc("update_client", {
      p_client_id: clientId,
      p_first_name: firstName,
      p_last_name: lastName || undefined,
      p_preferred_language: language,
      p_note: note || undefined,
      p_channels: channelsToSave,
    });
    if (error) {
      console.error("saveClient: update_client failed", error.code);
      return { errors: {}, formError: "save_failed", duplicates: [] };
    }
    savedId = clientId;
  } else {
    const sourceRaw = text(formData, "source", 30);
    const serviceRaw = text(formData, "serviceId", 36);
    const { data, error } = await supabase.rpc("create_client", {
      p_first_name: firstName,
      p_last_name: lastName || undefined,
      p_preferred_language: language,
      p_note: note || undefined,
      p_channels: channelsToSave,
      p_inquiry_source: isManualSource(sourceRaw) ? sourceRaw : undefined,
      p_service_id: UUID.test(serviceRaw) ? serviceRaw : undefined,
      p_message: text(formData, "message", 4000) || undefined,
    });
    if (error || !data) {
      console.error("saveClient: create_client failed", error?.code);
      return { errors: {}, formError: "save_failed", duplicates: [] };
    }
    savedId = data;
  }

  return redirect({ href: `/clients/${savedId}`, locale });
}
