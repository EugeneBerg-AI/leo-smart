"use server";

import { refresh } from "next/cache";
import { getStaffForAction } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isLostReason, isManualSource, isStatus } from "@/lib/inquiry";

// Server Actions звернень (картка клієнтки). Кожна дія — один дотик Ірини.
//
// Правила (втрачено → потрібна причина; lost/closed очищають наступну дію; день → 10:00 Варшави)
// живуть у базі: RPC set_inquiry_status / set_inquiry_next_action (міграція 20261215175048).
// Тут — лише перевірка вхідних значень і виклик.
//
// Після успіху refresh() перемальовує поточний екран з новими даними (Next 16).
// У лог — лише коди помилок, без даних клієнток.

export type InquiryActionResult = { ok: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// «2026-02-30» відкидаємо: дата має існувати в календарі
function isRealDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

export async function setInquiryStatus(
  inquiryId: string,
  status: string,
  lostReason?: string,
): Promise<InquiryActionResult> {
  if (!UUID.test(inquiryId) || !isStatus(status)) return { ok: false };
  if (status === "lost" && !isLostReason(lostReason)) return { ok: false };
  if (!(await getStaffForAction())) return { ok: false };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_inquiry_status", {
    p_inquiry_id: inquiryId,
    p_status: status,
    p_lost_reason: status === "lost" && isLostReason(lostReason) ? lostReason : undefined,
  });
  if (error) {
    console.error("setInquiryStatus failed", error.code);
    return { ok: false };
  }

  refresh();
  return { ok: true };
}

// date = null — прибрати наступну дію
export async function setInquiryNextAction(
  inquiryId: string,
  date: string | null,
  note: string,
): Promise<InquiryActionResult> {
  if (!UUID.test(inquiryId)) return { ok: false };
  if (date !== null && !isRealDate(date)) return { ok: false };
  if (!(await getStaffForAction())) return { ok: false };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_inquiry_next_action", {
    p_inquiry_id: inquiryId,
    // NULL = прибрати дію. Параметр без default, тому null треба передати явно (пропуск = «функцію не знайдено»);
    // генератор типів Supabase не позначає параметри функцій як nullable, звідси приведення типу.
    p_date: date as string,
    p_note: note.trim().slice(0, 500) || undefined,
  });
  if (error) {
    console.error("setInquiryNextAction failed", error.code);
    return { ok: false };
  }

  refresh();
  return { ok: true };
}

// Нове звернення наявної клієнтки (вона написала знову). Звичайний INSERT — RLS дозволяє;
// status = 'new' і created_by = auth.uid() — значення за замовчуванням у базі.
export async function createInquiry(
  clientId: string,
  source: string,
  serviceId: string,
  message: string,
): Promise<InquiryActionResult> {
  if (!UUID.test(clientId) || !isManualSource(source)) return { ok: false };
  if (serviceId && !UUID.test(serviceId)) return { ok: false };
  if (!(await getStaffForAction())) return { ok: false };

  const supabase = await createClient();
  const { error } = await supabase.from("inquiries").insert({
    client_id: clientId,
    source,
    service_id: serviceId || null,
    message: message.trim().slice(0, 4000) || null,
  });
  if (error) {
    console.error("createInquiry failed", error.code);
    return { ok: false };
  }

  refresh();
  return { ok: true };
}
