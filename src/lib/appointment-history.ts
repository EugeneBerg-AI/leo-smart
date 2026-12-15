import "server-only";

import { getLocale, getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { TIME_ZONE } from "@/lib/calendar";
import type { Database } from "@/lib/supabase/database.types";

// Записи клієнтки з історією змін (appointment_changes пише тригер у базі) —
// готові рядки для блоку «Історія» за макетом: дата · «Послуга · ціна» · статус і «було → стало».

type Enums = Database["public"]["Enums"];
export type AppointmentStatus = Enums["appointment_status"];

export type HistoryEntry = {
  id: string;
  dateLabel: string; // «16.12»
  title: string; // «Перманентний макіяж брів · 650 zł»
  subtitle: string; // «ср, 16 грудня, 10:00–12:00 · Заплановано»
  status: AppointmentStatus;
  changes: string[]; // «Перенесено: 16.12 10:00 → 17.12 12:00 · Попросила клієнтка»
};

type ChangeRow = {
  change_type: Enums["change_type"];
  old_starts_at: string | null;
  new_starts_at: string | null;
  old_status: AppointmentStatus | null;
  new_status: AppointmentStatus | null;
  reason: string | null;
  actor_type: Enums["actor_type"];
  created_at: string;
};

export const HISTORY_SELECT = `id, starts_at, ends_at, status, price_pln, cancelled_by, note,
  services(name_pl, name_uk, name_ru),
  appointment_changes(change_type, old_starts_at, new_starts_at, old_status, new_status, reason, actor_type, created_at)`;

export async function makeHistoryFormatter() {
  const locale = await getLocale();
  const t = await getTranslations("Appointment");
  const dayMonth = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", timeZone: TIME_ZONE });
  const dayMonthTime = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: TIME_ZONE,
  });
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TIME_ZONE });
  const longDay = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long", timeZone: TIME_ZONE });

  const serviceName = (s: { name_pl: string; name_uk: string; name_ru: string } | null) =>
    s ? (locale === "uk" ? s.name_uk : locale === "ru" ? s.name_ru : s.name_pl) : "—";

  // Один рядок історії. «Створено» показуємо лише на екрані запису (includeCreated).
  const describe = (c: ChangeRow, cancelledBy: Enums["cancelled_by"] | null, includeCreated: boolean): string | null => {
    const by = c.actor_type === "ai" ? ` · ${t("byAi")}` : "";
    const reason = c.reason ? ` · ${c.reason}` : "";
    if (c.change_type === "created") {
      return includeCreated ? `${t("change.created")} ${dayMonthTime.format(new Date(c.created_at))}${by}` : null;
    }
    if (c.change_type === "rescheduled" && c.old_starts_at && c.new_starts_at) {
      return `${t("change.rescheduled")}: ${dayMonthTime.format(new Date(c.old_starts_at))} → ${dayMonthTime.format(new Date(c.new_starts_at))}${reason}${by}`;
    }
    if (c.change_type === "status_changed" && c.new_status) {
      if (c.new_status === "cancelled") {
        const who = cancelledBy ? ` (${t(`cancelledBy.${cancelledBy}`)})` : "";
        return `${t("status.cancelled")}${who}${reason}${by}`;
      }
      const from = c.old_status && c.old_status !== "scheduled" ? `${t(`status.${c.old_status}`)} → ` : "";
      return `${from}${t(`status.${c.new_status}`)}${reason}${by}`;
    }
    return null;
  };

  return function format(
    row: {
      id: string;
      starts_at: string;
      ends_at: string;
      status: AppointmentStatus;
      price_pln: number;
      cancelled_by: Enums["cancelled_by"] | null;
      services: { name_pl: string; name_uk: string; name_ru: string } | null;
      appointment_changes: ChangeRow[];
    },
    includeCreated = false,
  ): HistoryEntry {
    const start = new Date(row.starts_at);
    const changes = [...row.appointment_changes]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((c) => describe(c, row.cancelled_by, includeCreated))
      .filter((line): line is string => Boolean(line));
    return {
      id: row.id,
      dateLabel: dayMonth.format(start),
      title: `${serviceName(row.services)} · ${Number(row.price_pln)} zł`,
      subtitle: `${longDay.format(start)}, ${time.format(start)}–${time.format(new Date(row.ends_at))} · ${t(`status.${row.status}`)}`,
      status: row.status,
      changes,
    };
  };
}

// Усі записи клієнтки, нові зверху (для картки клієнтки)
export async function getClientHistory(clientId: string): Promise<HistoryEntry[]> {
  const supabase = await createClient();
  const [{ data, error }, format] = await Promise.all([
    supabase.from("appointments").select(HISTORY_SELECT).eq("client_id", clientId).order("starts_at", { ascending: false }),
    makeHistoryFormatter(),
  ]);
  if (error) {
    console.error("getClientHistory failed", error.code);
    throw new Error("History lookup failed");
  }
  return data.map((row) => format(row));
}
