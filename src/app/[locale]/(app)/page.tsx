import { Suspense } from "react";
import { connection } from "next/server";
import { useTranslations } from "next-intl";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getStaff } from "@/lib/auth";
import { signOut } from "@/lib/auth-actions";
import { createClient } from "@/lib/supabase/server";
import { addDays, dateForLabel, serviceName, shortTime, todayInWarsaw } from "@/lib/calendar";
import { statusTone } from "@/lib/inquiry";
import { ScreenHeader, EmptyCard, capitalize } from "@/components/screen-header";
import { UnmarkedVisit } from "@/components/unmarked-visit";

// «Сьогодні» за макетом (екран Main), обсяг R1 — розд. 10 v1.3.1:
//   шапка (дата + «Тиждень →») → кнопки «+ Клієнтка / + Звернення / + Запис»
//   → «Позначте вчорашні візити» (минулі записи без підсумку, кнопки прямо в списку)
//   → «Записи сьогодні» → «Звернення» (нові, «Чекає відповіді», наступна дія на сьогодні / прострочена).
// Не в R1: кнопка голосу (R6), «Написати сьогодні: N» (R2).
//
// Дані — три RPC паралельно (межі «сьогодні» рахує база, за Варшавою):
//   calendar_appointments(сьогодні, 1), today_inquiries(), unmarked_appointments().
// Усе, що залежить від запиту (дата, дані), — у <Suspense>; кнопки «+» показуються миттєво.

export default function TodayPage() {
  const t = useTranslations("Today");

  return (
    <>
      <Suspense fallback={<ScreenHeader title={" "} />}>
        <TodayHeader />
      </Suspense>
      <main className="flex flex-col gap-4 px-5 pb-4 pt-1">
        <nav aria-label={t("quickAddLabel")} className="grid grid-cols-3 gap-2">
          <QuickAdd href="/clients/new" label={t("addClient")} />
          <QuickAdd href="/inquiries/new" label={t("addInquiry")} />
          <QuickAdd href="/appointments/new" label={t("addAppointment")} />
        </nav>
        <Suspense fallback={<TodaySkeleton />}>
          <TodayContent />
        </Suspense>
        <Suspense fallback={null}>
          <SignedIn />
        </Suspense>
      </main>
    </>
  );
}

function QuickAdd({ href, label }: { href: "/clients/new" | "/inquiries/new" | "/appointments/new"; label: string }) {
  return (
    <Link
      href={href}
      className="flex h-12 items-center justify-center rounded-xl border border-line bg-white px-1 text-sm font-bold text-accent"
    >
      {label}
    </Link>
  );
}

async function TodayHeader() {
  await connection(); // «сьогодні» — на момент запиту, а не збірки
  const [t, format] = await Promise.all([getTranslations("Today"), getFormatter()]);
  // Часовий пояс Europe/Warsaw задано в src/i18n/request.ts
  const today = capitalize(format.dateTime(new Date(), { weekday: "long", day: "numeric", month: "long" }));

  return (
    <ScreenHeader
      title={today}
      action={
        <Link
          href={{ pathname: "/calendar", query: { v: "week" } }}
          className="shrink-0 py-3 text-sm font-bold text-accent"
        >
          {t("week")}
        </Link>
      }
    />
  );
}

// ---------------------------------------------------------------------------

async function TodayContent() {
  await getStaff();
  const today = todayInWarsaw();
  const supabase = await createClient();
  const [appointments, inquiries, unmarked, t, tAppointment, tInquiry, format, locale] = await Promise.all([
    supabase.rpc("calendar_appointments", { p_from: today, p_days: 1 }),
    supabase.rpc("today_inquiries"),
    supabase.rpc("unmarked_appointments", { p_limit: 50 }),
    getTranslations("Today"),
    getTranslations("Appointment"),
    getTranslations("Inquiry"),
    getFormatter(),
    getLocale(),
  ]);
  for (const [name, result] of [
    ["calendar_appointments", appointments],
    ["today_inquiries", inquiries],
    ["unmarked_appointments", unmarked],
  ] as const) {
    if (result.error) {
      console.error(`today: ${name} failed`, result.error.code); // лише код, без даних
      throw new Error("Today load failed");
    }
  }
  const appts = appointments.data ?? [];
  const inqs = inquiries.data ?? [];
  const past = unmarked.data ?? [];

  const yesterday = addDays(today, -1);
  const fullName = (first: string, last: string | null) => [first, last].filter(Boolean).join(" ");
  const duration = (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h && m ? t("durationHM", { h, m }) : h ? t("durationH", { h }) : t("durationM", { m });
  };
  const dayLabel = (iso: string) =>
    iso === yesterday
      ? t("yesterday")
      : capitalize(format.dateTime(dateForLabel(iso), { weekday: "short", day: "numeric", month: "short" }));

  return (
    <>
      {/* Минулі записи без підсумку — підсвічений блок, кнопки прямо в рядку */}
      {past.length > 0 && (
        <section aria-labelledby="unmarked-title" className="flex flex-col gap-3 rounded-2xl bg-accent-soft p-4">
          <div className="flex flex-col gap-0.5">
            <h2 id="unmarked-title" className="text-[17px] font-extrabold text-accent">
              {past.every((a) => a.local_date === yesterday) ? t("unmarkedYesterday") : t("unmarkedPast")}
            </h2>
            <p className="text-[13px] text-[#5F4A40]">{t("unmarkedHint")}</p>
          </div>
          <ul className="flex flex-col gap-2">
            {past.map((a) => (
              <li key={a.id}>
                <UnmarkedVisit
                  appointmentId={a.id}
                  when={`${dayLabel(a.local_date)} · ${shortTime(a.local_start)}`}
                  name={fullName(a.first_name, a.last_name)}
                  service={serviceName(locale, a)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Записи сьогодні (макет: час · ім'я · послуга й тривалість · позначка) */}
      <section aria-labelledby="appointments-title" className="flex flex-col gap-2.5">
        <div className="mt-1 flex items-baseline justify-between">
          <h2 id="appointments-title" className="text-lg font-extrabold">
            {t("appointmentsTitle")}
          </h2>
          {appts.length > 0 && <span className="text-[13px] text-muted">{t("appointmentsCount", { count: appts.length })}</span>}
        </div>
        {appts.length === 0 ? (
          <EmptyCard title={t("emptyTitle")} />
        ) : (
          <ul className="flex flex-col gap-2.5">
            {appts.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/appointments/${a.id}`}
                  className={`flex items-center gap-3.5 rounded-[14px] bg-white px-3.5 py-3 ${a.status !== "scheduled" ? "text-muted" : ""}`}
                >
                  <span className="w-[52px] shrink-0 text-[15px] font-extrabold">{shortTime(a.local_start)}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-[15px] font-bold">{fullName(a.first_name, a.last_name)}</span>
                    <span className="flex gap-1 text-[13px] text-muted">
                      <span className="truncate">{serviceName(locale, a)}</span>
                      <span className="shrink-0">· {duration(a.duration_min)}</span>
                    </span>
                  </span>
                  {a.status !== "scheduled" && (
                    <span className="shrink-0 rounded-lg bg-chip px-2 py-1 text-xs font-bold text-muted">
                      {tAppointment(`status.${a.status}`)}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Звернення, якими треба зайнятися сьогодні */}
      <section aria-labelledby="inquiries-title" className="flex flex-col gap-2.5">
        <div className="mt-1 flex items-baseline justify-between">
          <h2 id="inquiries-title" className="text-lg font-extrabold">
            {t("inquiriesTitle")}
          </h2>
          {inqs.length > 0 && <span className="text-[13px] text-muted">{inqs.length}</span>}
        </div>
        {inqs.length === 0 ? (
          <EmptyCard title={t("inquiriesEmpty")} />
        ) : (
          <ul className="flex flex-col gap-2.5">
            {inqs.map((i) => (
              <li key={i.id}>
                <Link href={`/clients/${i.client_id}`} className="flex flex-col gap-1 rounded-[14px] bg-white px-3.5 py-3">
                  <span className="flex items-center justify-between gap-3">
                    <span className="truncate text-[15px] font-bold">{fullName(i.first_name, i.last_name)}</span>
                    <span className={`shrink-0 rounded-lg px-2 py-1 text-xs font-bold ${statusTone(i.status)}`}>
                      {tInquiry(`status.${i.status}`)}
                    </span>
                  </span>
                  <span className="truncate text-[13px] text-muted">
                    {(locale === "uk" ? i.service_uk : locale === "ru" ? i.service_ru : i.service_pl) ?? t("serviceUnknown")}
                    {" · "}
                    {tInquiry(`source.${i.source}`)}
                  </span>
                  {i.message_preview && <span className="line-clamp-1 text-[13px] text-[#3B342F]">«{i.message_preview}»</span>}
                  {i.action_due && i.next_action_date && (
                    <span className={`text-[13px] font-bold ${i.action_overdue ? "text-accent" : "text-info"}`}>
                      {i.action_overdue
                        ? t("actionOverdue", { date: format.dateTime(dateForLabel(i.next_action_date), { day: "numeric", month: "short" }) })
                        : t("actionToday")}
                      {i.next_action_note && ` · ${i.next_action_note}`}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

// Унизу: хто увійшов і «Вийти» (у макеті цього немає — тому не в шапці)
async function SignedIn() {
  const [staff, t, locale] = await Promise.all([getStaff(), getTranslations("Today"), getLocale()]);
  return (
    <form action={signOut} className="mt-2 flex items-center justify-center gap-2 text-[13px] text-muted">
      <input type="hidden" name="locale" value={locale} />
      <span>{t("signedInAs", { name: staff.displayName })}</span>
      <span aria-hidden="true">·</span>
      <button type="submit" className="py-3 font-bold text-accent">
        {t("signOut")}
      </button>
    </form>
  );
}

function TodaySkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-2.5">
      <div className="mt-1 h-7 w-40 rounded-lg bg-white/60" />
      <div className="h-[66px] rounded-[14px] bg-white/60" />
      <div className="h-[66px] rounded-[14px] bg-white/60" />
    </div>
  );
}
