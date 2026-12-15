import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { escapeHtml, sendTelegram } from "@/lib/telegram";

// Telegram-картка нової заявки з сайту (рішення Євгена 15.12, розд. 10 v1.3.1):
// ім'я, телефон, послуга + ціна, бажаний час, коментар, Instagram, мова, UTM,
// позначки «можливий дублікат» / «повторне звернення» + кнопка «Відкрити картку клієнтки».
// Без кнопок «Беру» / «Не цільова» (R2+).
//
// Текст — українською (читає Ірина). Дані клієнтки екрануються (HTML-режим Bot API).
// Персональні дані йдуть лише в Telegram (зазначено в політиці, розд. 4) — не в лог.

// Адреса застосунку для кнопки. Кнопка Telegram приймає лише http(s) — localhost не підійде,
// тож і з локальної розробки посилання веде на робочий застосунок (база та сама).
const APP_URL = "https://app.leoluxe.pl";

const LANG_LABEL: Record<string, string> = { pl: "PL", uk: "UA", ru: "RU", en: "EN" };

export type InquiryCard = {
  inquiryId: string;
  clientId: string;
  name: string;
  phoneDisplay: string; // +48 600 123 456
  language: string;
  serviceId?: string;
  preferredTime?: string;
  message?: string;
  instagram?: { display: string; url: string };
  utm: { source?: string; medium?: string; campaign?: string };
};

function formatPrice(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(2)} zł`;
}

export async function notifyNewInquiry(card: InquiryCard): Promise<void> {
  const supabase = createAdminClient();

  // Послуга й позначки — з бази (ціна — поточна з довідника)
  const [service, client, inquiryCount] = await Promise.all([
    card.serviceId
      ? supabase.from("services").select("name_uk, price_pln").eq("id", card.serviceId).maybeSingle()
      : Promise.resolve(null),
    supabase.from("clients").select("possible_duplicate_of").eq("id", card.clientId).maybeSingle(),
    supabase.from("inquiries").select("id", { count: "exact", head: true }).eq("client_id", card.clientId),
  ]);

  const isDuplicate = Boolean(client?.data?.possible_duplicate_of);
  const isRepeat = (inquiryCount.count ?? 0) > 1;

  const lines: string[] = ["🔥 <b>Нова заявка з сайту</b>"];
  if (isRepeat) lines.push("🔁 <b>Повторне звернення</b> — клієнтка вже є в базі");
  if (isDuplicate) lines.push("⚠️ <b>Можливий дублікат</b> — цей телефон є в іншої клієнтки");
  lines.push("");

  lines.push(`👤 <b>${escapeHtml(card.name)}</b>`);
  lines.push(`📞 ${escapeHtml(card.phoneDisplay)}`);

  const s = service?.data;
  lines.push(
    s ? `💄 ${escapeHtml(s.name_uk)} — ${formatPrice(Number(s.price_pln))}` : "💄 Послугу не обрала (консультація)",
  );
  if (card.preferredTime) lines.push(`🕒 ${escapeHtml(card.preferredTime)}`);
  if (card.message) lines.push(`💬 ${escapeHtml(card.message)}`);
  if (card.instagram) {
    lines.push(`📷 <a href="${escapeHtml(card.instagram.url)}">${escapeHtml(card.instagram.display)}</a>`);
  }

  const utm = [card.utm.source, card.utm.medium, card.utm.campaign].filter(Boolean);
  const meta = [`мова ${LANG_LABEL[card.language] ?? card.language}`];
  if (utm.length) meta.push(`UTM: ${escapeHtml(utm.join(" / "))}`);
  lines.push("", `🌐 ${meta.join(" · ")}`);

  const sent = await sendTelegram(lines.join("\n"), {
    text: "Відкрити картку клієнтки", // рішення Євгена 15.12: веде на картку, не на застосунок загалом
    // без мови в адресі — застосунок відкриє мову, яку обрала Ірина (cookie next-intl)
    url: `${APP_URL}/clients/${card.clientId}`,
  });
  if (!sent) console.error("notifyNewInquiry: сповіщення не доставлено", card.inquiryId);
}
