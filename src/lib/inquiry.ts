import type { Database } from "@/lib/supabase/database.types";

// Значення enum-ів звернень (з бази) і порядок, у якому їх показуємо кнопками.
// Підписи — у messages/*.json → Inquiry.status / Inquiry.source / Inquiry.lostReason / Lang.

type Enums = Database["public"]["Enums"];
export type InquiryStatus = Enums["inquiry_status"];
export type InquirySource = Enums["inquiry_source"];
export type LostReason = Enums["lost_reason"];
export type ClientLang = Enums["lang"];

// follow_up_due — з R2, у R1 не показуємо як варіант вибору
export const STATUSES: InquiryStatus[] = [
  "new",
  "awaiting_irina",
  "awaiting_client",
  "booked",
  "lost",
  "closed",
];

// Порядок — за частотою (baseline: ~94 % — Facebook)
export const SOURCES: InquirySource[] = [
  "facebook_page",
  "facebook_group",
  "messenger",
  "instagram",
  "phone",
  "referral",
  "website",
  "other",
];

// Джерела, які Ірина обирає вручну. Без 'website': звернення з сайту створює лише публічна форма (R1.5),
// і база вимагає для нього privacy_notice_version (CHECK inquiries_website_privacy_chk).
// У фільтрі списку 'website' лишається (SOURCES).
export const MANUAL_SOURCES: InquirySource[] = SOURCES.filter((s) => s !== "website");

export function isManualSource(value: unknown): value is InquirySource {
  return typeof value === "string" && (MANUAL_SOURCES as string[]).includes(value);
}

export function isLostReason(value: unknown): value is LostReason {
  return typeof value === "string" && (LOST_REASONS as string[]).includes(value);
}

export const LOST_REASONS: LostReason[] = [
  "price",
  "no_reply",
  "chose_other",
  "timing",
  "not_suitable",
  "other",
];

export const LANGS: ClientLang[] = ["pl", "uk", "ru", "en"];

export function isStatus(value: unknown): value is InquiryStatus {
  return typeof value === "string" && (STATUSES as string[]).includes(value);
}

export function isSource(value: unknown): value is InquirySource {
  return typeof value === "string" && (SOURCES as string[]).includes(value);
}

// Колір позначки статусу (токени з globals.css)
export function statusTone(status: InquiryStatus): string {
  switch (status) {
    case "new":
    case "awaiting_irina":
      return "bg-accent-soft text-accent";
    case "booked":
      return "bg-info-soft text-info";
    default:
      return "bg-chip text-muted";
  }
}

// Ініціали для кружечка: «Марта Вишневська» → «МВ»
export function initials(firstName: string, lastName: string | null): string {
  return (firstName.charAt(0) + (lastName?.charAt(0) ?? "")).toUpperCase();
}
