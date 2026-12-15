import { Suspense } from "react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ScreenHeader, capitalize } from "@/components/screen-header";
import { getStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  DAY_END_HOUR,
  DAY_START_HOUR,
  addDays,
  dateForLabel,
  isIsoDate,
  minutesNowInWarsaw,
  mondayOf,
  serviceName,
  shortName,
  shortTime,
  timeToMinutes,
  todayInWarsaw,
  weekdayIndex,
} from "@/lib/calendar";
import type { Database } from "@/lib/supabase/database.types";

// «Календар» за макетом: смужка тижня + день по годинах (10:00–21:00) або тиждень списком.
// Стан — в адресі: ?d=YYYY-MM-DD (обраний день) і ?v=day|week, тому «Назад» і
// оновлення сторінки повертають той самий день.
// Дані — один виклик RPC calendar_appointments на тиждень (пн–нд, межі за Варшавою;
// скасовані не повертаються — вони не займають час).
// Неділя — вихідний: у смужці з'являється, лише якщо на неї є запис (або її обрано).
// Дотик на вільне місце дня → новий запис на цей час; на запис → картка запису.

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type Row = Database["public"]["Functions"]["calendar_appointments"]["Returns"][number];
type View = "day" | "week";

const HOUR_PX = 56; // висота години в сітці дня (півгодини = 28 px — зручно влучити пальцем)

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function CalendarPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<CalendarSkeleton />}>
      <CalendarScreen searchParams={searchParams} />
    </Suspense>
  );
}

function href(day: string, view: View) {
  return { pathname: "/calendar", query: { d: day, v: view } };
}

async function CalendarScreen({ searchParams }: { searchParams: SearchParams }) {
  await getStaff();
  const params = await searchParams;
  const today = todayInWarsaw();
  const rawDay = first(params.d);
  const day = isIsoDate(rawDay) ? rawDay : today;
  const view: View = first(params.v) === "week" ? "week" : "day";
  const monday = mondayOf(day);

  const supabase = await createClient();
  const [{ data, error }, t, format, locale] = await Promise.all([
    supabase.rpc("calendar_appointments", { p_from: monday, p_days: 7 }),
    getTranslations("Calendar"),
    getFormatter(),
    getLocale(),
  ]);
  if (error) {
    console.error("calendar_appointments failed", error.code);
    throw new Error("Calendar load failed");
  }

  // Записи по днях
  const byDay = new Map<string, Row[]>();
  for (const row of data) {
    const list = byDay.get(row.local_date) ?? [];
    list.push(row);
    byDay.set(row.local_date, list);
  }

  const sunday = addDays(monday, 6);
  const showSunday = byDay.has(sunday) || day === sunday;
  const days = Array.from({ length: showSunday ? 7 : 6 }, (_, i) => addDays(monday, i));

  const monthTitle = capitalize(
    format.dateTime(dateForLabel(day), {
      month: "long",
      ...(day.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}),
    }),
  );
  const inThisWeek = mondayOf(today) === monday;

  return (
    <>
      <ScreenHeader
        title={monthTitle}
        action={
          <Link
            href={{ pathname: "/appointments/new", query: { date: day } }}
            className="flex h-11 shrink-0 items-center rounded-xl bg-ink px-4 text-sm font-bold text-white"
          >
            {t("add")}
          </Link>
        }
      />

      <main className="flex flex-col gap-3 px-4 pb-4">
        {/* Тиждень: ‹ › і «Сьогодні», перемикач День / Тиждень */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Link
              href={href(addDays(day, -7), view)}
              aria-label={t("prevWeek")}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white"
            >
              <Chevron dir="left" />
            </Link>
            <Link
              href={href(addDays(day, 7), view)}
              aria-label={t("nextWeek")}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white"
            >
              <Chevron dir="right" />
            </Link>
            {(!inThisWeek || day !== today) && (
              <Link href={href(today, view)} className="flex h-11 items-center rounded-xl bg-white px-3 text-sm font-bold">
                {t("today")}
              </Link>
            )}
          </div>
          <div className="flex rounded-xl bg-chip p-1" role="group" aria-label={t("viewLabel")}>
            {(["day", "week"] as const).map((v) => (
              <Link
                key={v}
                href={href(day, v)}
                aria-current={view === v ? "page" : undefined}
                className={`flex h-9 items-center rounded-lg px-3 text-sm font-bold ${
                  view === v ? "bg-white text-ink" : "text-muted"
                }`}
              >
                {t(v)}
              </Link>
            ))}
          </div>
        </div>

        {/* Смужка днів за макетом */}
        <nav aria-label={t("weekLabel")} className={`grid gap-1.5 ${showSunday ? "grid-cols-7" : "grid-cols-6"}`}>
          {days.map((d) => {
            const selected = view === "day" && d === day;
            const has = byDay.has(d);
            const label = dateForLabel(d);
            return (
              <Link
                key={d}
                href={href(d, "day")}
                aria-current={selected ? "date" : undefined}
                aria-label={capitalize(format.dateTime(label, { weekday: "long", day: "numeric", month: "long" }))}
                className={`flex h-16 flex-col items-center justify-center gap-0.5 rounded-[14px] ${
                  selected ? "bg-ink text-white" : "bg-white text-ink"
                } ${d === today && !selected ? "ring-2 ring-accent ring-inset" : ""}`}
              >
                <span className="text-[11px] font-semibold">{capitalize(format.dateTime(label, { weekday: "short" }))}</span>
                <span className="text-[17px] font-extrabold">{format.dateTime(label, { day: "numeric" })}</span>
                <span
                  aria-hidden="true"
                  className={`h-[5px] w-[5px] rounded-full ${has ? (selected ? "bg-white" : "bg-accent") : "bg-transparent"}`}
                />
              </Link>
            );
          })}
        </nav>

        {view === "day" ? (
          <DayGrid
            day={day}
            rows={byDay.get(day) ?? []}
            nowMinutes={day === today ? minutesNowInWarsaw() : null}
            locale={locale}
            labels={{
              title: capitalize(format.dateTime(dateForLabel(day), { weekday: "long", day: "numeric", month: "long" })),
              dayOff: weekdayIndex(day) === 6 ? t("dayOff") : null,
              free: t("freeSlot"),
              completed: t("status.completed"),
              noShow: t("status.no_show"),
            }}
          />
        ) : (
          <WeekList
            days={days}
            byDay={byDay}
            today={today}
            locale={locale}
            formatDay={(d) => capitalize(format.dateTime(dateForLabel(d), { weekday: "long", day: "numeric", month: "long" }))}
            labels={{ empty: t("noAppointments"), completed: t("status.completed"), noShow: t("status.no_show") }}
          />
        )}
      </main>
    </>
  );
}

// ---------------------------------------------------------------------------
// День: сітка по годинах. Вільні півгодини — посилання «новий запис на цей час».

function DayGrid({
  day,
  rows,
  nowMinutes,
  locale,
  labels,
}: {
  day: string;
  rows: Row[];
  nowMinutes: number | null;
  locale: string;
  labels: { title: string; dayOff: string | null; free: string; completed: string; noShow: string };
}) {
  // Сітка 10–21, розширюється, якщо запис виходить за ці години
  let startHour = DAY_START_HOUR;
  let endHour = DAY_END_HOUR;
  for (const r of rows) {
    startHour = Math.min(startHour, Math.floor(timeToMinutes(r.local_start) / 60));
    const end = r.local_end < r.local_start ? 24 * 60 : timeToMinutes(r.local_end); // кінець після півночі
    endHour = Math.max(endHour, Math.ceil(end / 60));
  }
  const top = (minutes: number) => ((minutes - startHour * 60) / 60) * HOUR_PX;
  const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i);
  const slots = Array.from({ length: (endHour - startHour) * 2 }, (_, i) => startHour * 60 + i * 30);

  return (
    <section aria-label={labels.title} className="flex flex-col gap-2">
      <h2 className="px-1 text-[15px] font-bold text-muted">
        {labels.title}
        {labels.dayOff && <span className="font-semibold"> · {labels.dayOff}</span>}
      </h2>
      <div className="relative ml-12 mr-1" style={{ height: (endHour - startHour) * HOUR_PX }}>
        {hours.map((h) => (
          <div key={h} className="absolute inset-x-0 border-t border-line" style={{ top: top(h * 60) }}>
            <span className="absolute -left-12 -top-2 w-10 text-right text-xs text-muted">{h}:00</span>
          </div>
        ))}

        {/* Вільні півгодини (під записами) */}
        {slots.map((m) => {
          const hh = String(Math.floor(m / 60)).padStart(2, "0");
          const mm = String(m % 60).padStart(2, "0");
          return (
            <Link
              key={m}
              href={{ pathname: "/appointments/new", query: { date: day, time: `${hh}:${mm}` } }}
              aria-label={`${labels.free} ${hh}:${mm}`}
              className="absolute inset-x-0 rounded-lg active:bg-accent-soft"
              style={{ top: top(m), height: HOUR_PX / 2 }}
            />
          );
        })}

        {rows.map((r) => {
          const start = timeToMinutes(r.local_start);
          const height = Math.max((r.duration_min / 60) * HOUR_PX - 4, 24);
          const done = r.status !== "scheduled";
          return (
            <Link
              key={r.id}
              href={`/appointments/${r.id}`}
              className={`absolute left-1 right-0 flex flex-col gap-0.5 overflow-hidden rounded-[10px] px-2.5 py-1.5 ${
                done
                  ? "bg-chip text-muted shadow-[inset_0_0_0_1px_var(--color-line)]"
                  : "bg-info-soft shadow-[inset_0_0_0_1px_#C9D6EC]"
              }`}
              style={{ top: top(start) + 2, height }}
            >
              <span className="truncate text-[13px] font-extrabold">
                {shortTime(r.local_start)} · {shortName(r.first_name, r.last_name)}
              </span>
              <span className="truncate text-xs text-[#3B342F]">
                {serviceName(locale, r)}
                {r.status === "completed" && ` · ${labels.completed}`}
                {r.status === "no_show" && ` · ${labels.noShow}`}
              </span>
            </Link>
          );
        })}

        {nowMinutes !== null && nowMinutes >= startHour * 60 && nowMinutes <= endHour * 60 && (
          <div aria-hidden="true" className="pointer-events-none absolute -left-1.5 right-0 flex items-center" style={{ top: top(nowMinutes) - 4 }}>
            <span className="h-2 w-2 rounded-full bg-accent" />
            <span className="h-0.5 flex-1 bg-accent" />
          </div>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Тиждень: компактний список по днях (6–7 колонок по годинах на iPhone нечитабельні).

function WeekList({
  days,
  byDay,
  today,
  locale,
  formatDay,
  labels,
}: {
  days: string[];
  byDay: Map<string, Row[]>;
  today: string;
  locale: string;
  formatDay: (d: string) => string;
  labels: { empty: string; completed: string; noShow: string };
}) {
  return (
    <div className="flex flex-col gap-3">
      {days.map((d) => {
        const rows = byDay.get(d) ?? [];
        return (
          <section key={d} className="flex flex-col gap-1.5">
            <Link href={href(d, "day")} className={`px-1 text-[15px] font-bold ${d === today ? "text-accent" : "text-muted"}`}>
              {formatDay(d)}
            </Link>
            {rows.length ? (
              <ul className="flex flex-col rounded-2xl bg-white px-4">
                {rows.map((r, i) => (
                  <li key={r.id} className={i > 0 ? "border-t border-chip" : undefined}>
                    <Link href={`/appointments/${r.id}`} className={`flex gap-3 py-3 ${r.status !== "scheduled" ? "text-muted" : ""}`}>
                      <span className="w-[92px] shrink-0 text-[13px] font-bold">
                        {shortTime(r.local_start)}–{shortTime(r.local_end)}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-sm font-bold">{shortName(r.first_name, r.last_name)}</span>
                        <span className="truncate text-[13px] text-muted">
                          {serviceName(locale, r)}
                          {r.status === "completed" && ` · ${labels.completed}`}
                          {r.status === "no_show" && ` · ${labels.noShow}`}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl bg-white/60 px-4 py-3 text-[13px] text-muted">{labels.empty}</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === "left" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
}

function CalendarSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-3 px-4 pt-[max(24px,calc(env(safe-area-inset-top)+12px))]">
      <div className="h-[60px]" />
      <div className="h-11 rounded-xl bg-white/60" />
      <div className="h-16 rounded-[14px] bg-white/60" />
      <div className="h-96 rounded-2xl bg-white/60" />
    </div>
  );
}
