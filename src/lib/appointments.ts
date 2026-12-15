import "server-only";

import { createClient } from "@/lib/supabase/server";
import { TIME_ZONE, shortName } from "@/lib/calendar";
import type { InquiryStatus } from "@/lib/inquiry";

// Читання для екранів записів (RLS діє — клієнт Supabase від імені користувача).

export type BookingService = { id: string; name: string; durationMin: number; pricePln: number };

// Активні послуги для запису: назва мовою інтерфейсу + стандартні тривалість і ціна
// (підставляються у форму; у базі вони все одно фіксуються знімком на момент запису).
export async function getBookingServices(locale: string): Promise<BookingService[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("services")
    .select("id, name_pl, name_uk, name_ru, duration_min, price_pln")
    .eq("active", true)
    .order("sort_order");
  if (error) {
    console.error("getBookingServices failed", error.code);
    throw new Error("Services lookup failed");
  }
  return data.map((s) => ({
    id: s.id,
    name: locale === "uk" ? s.name_uk : locale === "ru" ? s.name_ru : s.name_pl,
    durationMin: s.duration_min,
    pricePln: Number(s.price_pln),
  }));
}

// «Відкрите» звернення — ще не вирішене: його запис і закриває (статус → «Записалась»).
export const OPEN_INQUIRY_STATUSES: InquiryStatus[] = ["new", "awaiting_irina", "awaiting_client", "follow_up_due"];

export type OpenInquiry = { id: string; serviceId: string | null; createdAt: string };

// Останнє відкрите звернення клієнтки (форма запису обирає його автоматично)
export async function getLatestOpenInquiry(clientId: string): Promise<OpenInquiry | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inquiries")
    .select("id, service_id, created_at")
    .eq("client_id", clientId)
    .in("status", OPEN_INQUIRY_STATUSES)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("getLatestOpenInquiry failed", error.code);
    throw new Error("Inquiry lookup failed");
  }
  return data ? { id: data.id, serviceId: data.service_id, createdAt: data.created_at } : null;
}

// Запис, з яким стався перетин (id приходить у DETAIL помилки 23P01):
// «10:00–12:30 · Марта В.» — щоб Ірина одразу бачила, чим зайнятий час.
export type Conflict = { start: string; end: string; name: string };

export async function getConflict(appointmentId: string): Promise<Conflict | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select("starts_at, ends_at, clients(first_name, last_name)")
    .eq("id", appointmentId)
    .maybeSingle();
  if (error || !data || !data.clients) return null;
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TIME_ZONE });
  return {
    start: time.format(new Date(data.starts_at)),
    end: time.format(new Date(data.ends_at)),
    name: shortName(data.clients.first_name, data.clients.last_name),
  };
}
