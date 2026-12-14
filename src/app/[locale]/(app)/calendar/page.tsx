import { Suspense } from "react";
import { connection } from "next/server";
import { useTranslations } from "next-intl";
import { getFormatter } from "next-intl/server";
import { ScreenHeader, EmptyCard, capitalize } from "@/components/screen-header";

// «Календар». У R1.1 — каркас: назва поточного місяця. День/тиждень і записи — у R1.3.
// Статичне (картка) показується миттєво; назва місяця (залежить від сьогоднішньої дати)
// довантажується у власному <Suspense> — так Next 16 робить перехід між вкладками миттєвим.
export default function CalendarPage() {
  const t = useTranslations("Calendar");

  return (
    <>
      <Suspense fallback={<ScreenHeader title={" "} />}>
        <MonthHeader />
      </Suspense>
      <main className="px-5 pb-4 pt-1">
        <EmptyCard title={t("emptyTitle")} />
      </main>
    </>
  );
}

async function MonthHeader() {
  await connection(); // поточний місяць — на момент запиту
  const format = await getFormatter();
  return <ScreenHeader title={capitalize(format.dateTime(new Date(), { month: "long" }))} />;
}
