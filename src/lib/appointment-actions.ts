"use server";

import { refresh } from "next/cache";
import { getStaffForAction } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isIsoDate } from "@/lib/calendar";
import { getConflict, getLatestOpenInquiry, type Conflict, type OpenInquiry } from "@/lib/appointments";

// Server Actions записів. Правила (перетин, знімок ціни/тривалості, звернення → «Записалась»)
// живуть у базі — RPC з міграції 20261215193931. Тут — перевірка вхідних значень, виклик
// і переклад коду помилки бази в зрозумілу для Ірини відповідь.
// У лог — лише коди помилок, без даних клієнток.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export type AppointmentError = "overlap" | "invalid" | "notFound" | "wrongState" | "failed";
export type AppointmentResult =
  | { ok: true; id?: string }
  | { ok: false; error: AppointmentError; conflict?: Conflict | null };

// Помилка RPC → відповідь форми. 23P01 — перетин: у details id запису, з яким перетин.
async function toFailure(
  where: string,
  error: { code: string; details?: string | null },
): Promise<AppointmentResult> {
  if (error.code === "23P01") {
    const conflictId = error.details && UUID.test(error.details) ? error.details : null;
    return { ok: false, error: "overlap", conflict: conflictId ? await getConflict(conflictId) : null };
  }
  console.error(`${where} failed`, error.code);
  if (error.code === "22023") return { ok: false, error: "invalid" };
  if (error.code === "P0002") return { ok: false, error: "notFound" };
  if (error.code === "55000") return { ok: false, error: "wrongState" };
  return { ok: false, error: "failed" };
}

// ---------------------------------------------------------------------------
// Пошук клієнтки у формі запису (з календаря). Та сама RPC search_clients, що й список.

export type ClientOption = { id: string; name: string; phone: string | null };

export async function findClients(query: string): Promise<ClientOption[]> {
  const q = query.trim().slice(0, 100);
  if (q.length < 2) return [];
  if (!(await getStaffForAction())) return [];

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_clients", { p_query: q, p_limit: 8 });
  if (error) {
    console.error("findClients failed", error.code); // без запиту (може містити телефон)
    return [];
  }
  return data.map((c) => ({
    id: c.id,
    name: [c.first_name, c.last_name].filter(Boolean).join(" "),
    phone: c.primary_phone || null,
  }));
}

// Відкрите звернення обраної клієнтки (щоб пов'язати з ним запис)
export async function findOpenInquiry(clientId: string): Promise<OpenInquiry | null> {
  if (!UUID.test(clientId)) return null;
  if (!(await getStaffForAction())) return null;
  return getLatestOpenInquiry(clientId);
}

// ---------------------------------------------------------------------------
// Новий запис

export type NewAppointmentInput = {
  clientId: string;
  serviceId: string;
  date: string; // YYYY-MM-DD за Варшавою
  time: string; // HH:MM за Варшавою
  inquiryId: string | null;
  durationMin: number | null; // null — з послуги
  pricePln: number | null; // null — з послуги
  note: string;
};

export async function createAppointment(input: NewAppointmentInput): Promise<AppointmentResult> {
  const { clientId, serviceId, date, time, inquiryId, durationMin, pricePln, note } = input;
  if (!UUID.test(clientId) || !UUID.test(serviceId) || !isIsoDate(date) || !TIME.test(time)) {
    return { ok: false, error: "invalid" };
  }
  if (inquiryId !== null && !UUID.test(inquiryId)) return { ok: false, error: "invalid" };
  if (durationMin !== null && !(Number.isInteger(durationMin) && durationMin >= 5 && durationMin <= 720)) {
    return { ok: false, error: "invalid" };
  }
  if (pricePln !== null && !(Number.isFinite(pricePln) && pricePln >= 0 && pricePln <= 99999)) {
    return { ok: false, error: "invalid" };
  }
  if (!(await getStaffForAction())) return { ok: false, error: "failed" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_appointment", {
    p_client_id: clientId,
    p_service_id: serviceId,
    p_date: date,
    p_time: time,
    p_inquiry_id: inquiryId ?? undefined,
    p_duration_min: durationMin ?? undefined,
    p_price_pln: pricePln ?? undefined,
    p_note: note.trim().slice(0, 4000) || undefined,
  });
  if (error) return toFailure("createAppointment", error);

  refresh();
  return { ok: true, id: data };
}

// ---------------------------------------------------------------------------
// Дії з наявним записом (екран запису)

export async function rescheduleAppointment(
  appointmentId: string,
  date: string,
  time: string,
  reason: string,
): Promise<AppointmentResult> {
  if (!UUID.test(appointmentId) || !isIsoDate(date) || !TIME.test(time)) return { ok: false, error: "invalid" };
  if (!(await getStaffForAction())) return { ok: false, error: "failed" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("reschedule_appointment", {
    p_appointment_id: appointmentId,
    p_date: date,
    p_time: time,
    p_reason: reason.trim().slice(0, 1000) || undefined,
  });
  if (error) return toFailure("rescheduleAppointment", error);

  refresh();
  return { ok: true };
}

const CANCELLED_BY = ["client", "studio"] as const;

export async function cancelAppointment(
  appointmentId: string,
  cancelledBy: string,
  reason: string,
): Promise<AppointmentResult> {
  const text = reason.trim().slice(0, 1000);
  if (!UUID.test(appointmentId) || !text) return { ok: false, error: "invalid" };
  if (!(CANCELLED_BY as readonly string[]).includes(cancelledBy)) return { ok: false, error: "invalid" };
  if (!(await getStaffForAction())) return { ok: false, error: "failed" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_appointment", {
    p_appointment_id: appointmentId,
    p_cancelled_by: cancelledBy as (typeof CANCELLED_BY)[number],
    p_reason: text,
  });
  if (error) return toFailure("cancelAppointment", error);

  refresh();
  return { ok: true };
}

export async function setAppointmentOutcome(appointmentId: string, status: string): Promise<AppointmentResult> {
  if (!UUID.test(appointmentId) || (status !== "completed" && status !== "no_show")) {
    return { ok: false, error: "invalid" };
  }
  if (!(await getStaffForAction())) return { ok: false, error: "failed" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_appointment_outcome", {
    p_appointment_id: appointmentId,
    p_status: status,
  });
  if (error) return toFailure("setAppointmentOutcome", error);

  refresh();
  return { ok: true };
}
