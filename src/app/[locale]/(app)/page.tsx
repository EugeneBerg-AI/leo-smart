import { Suspense } from "react";
import { connection } from "next/server";
import { useTranslations } from "next-intl";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { getStaff } from "@/lib/auth";
import { signOut } from "@/lib/auth-actions";
import { ScreenHeader, EmptyCard, capitalize } from "@/components/screen-header";

// «Сьогодні». У R1.1 — шапка з датою, привітання й вихід.
// Записи на сьогодні, нові звернення й кнопки «+» — у R1.4.
// Дата й ім'я залежать від запиту — вони в окремих <Suspense>, решта показується миттєво.
export default function TodayPage() {
  const t = useTranslations("Today");

  return (
    <>
      <Suspense fallback={<ScreenHeader title={" "} />}>
        <TodayHeader />
      </Suspense>
      <main className="flex flex-col gap-4 px-5 pb-4 pt-1">
        <Suspense fallback={<p className="text-[15px]">&nbsp;</p>}>
          <Greeting />
        </Suspense>
        <EmptyCard title={t("emptyTitle")} />
      </main>
    </>
  );
}

async function TodayHeader() {
  await connection(); // «сьогодні» — на момент запиту, а не збірки
  const [t, format, locale] = await Promise.all([
    getTranslations("Today"),
    getFormatter(),
    getLocale(),
  ]);
  // Часовий пояс Europe/Warsaw задано в src/i18n/request.ts
  const today = capitalize(
    format.dateTime(new Date(), { weekday: "long", day: "numeric", month: "long" }),
  );

  return (
    <ScreenHeader
      title={today}
      action={
        <form action={signOut}>
          <input type="hidden" name="locale" value={locale} />
          <button type="submit" className="py-3 text-sm font-bold text-accent">
            {t("signOut")}
          </button>
        </form>
      }
    />
  );
}

async function Greeting() {
  const [staff, t] = await Promise.all([getStaff(), getTranslations("Today")]);
  return <p className="text-[15px] text-muted">{t("hello", { name: staff.displayName })}</p>;
}
