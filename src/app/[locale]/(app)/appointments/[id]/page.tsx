import { Suspense } from "react";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BackHeader } from "@/components/screen-header";
import { BackLink } from "@/components/back-link";
import { AppointmentActions } from "@/components/appointment-actions";
import { getStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hasStarted, todayInWarsaw, TIME_ZONE } from "@/lib/calendar";
import { HISTORY_SELECT, makeHistoryFormatter } from "@/lib/appointment-history";

// Екран запису: що, коли, з ким → дії (Перенести / Скасувати / Завершено / Не прийшла)
// → повна історія змін цього запису (зі «Створено»). Правила дій — у базі (RPC R1.3).

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function AppointmentPage({ params }: { params: Params }) {
  const t = useTranslations("Appointment");
  return (
    <Suspense fallback={<div aria-busy="true" aria-label={t("title")} className="h-96" />}>
      <AppointmentScreen params={params} />
    </Suspense>
  );
}

async function AppointmentScreen({ params }: { params: Params }) {
  await getStaff();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const [{ data, error }, format, t] = await Promise.all([
    supabase
      .from("appointments")
      .select(`${HISTORY_SELECT}, client_id, clients(first_name, last_name)`)
      .eq("id", id)
      .maybeSingle(),
    makeHistoryFormatter(),
    getTranslations("Appointment"),
  ]);
  if (error) {
    console.error("appointment query failed", error.code);
    throw new Error("Appointment lookup failed");
  }
  if (!data) notFound();

  const entry = format(data, true);
  const localDate = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date(data.starts_at));
  const started = hasStarted(data.starts_at);
  const clientName = data.clients ? [data.clients.first_name, data.clients.last_name].filter(Boolean).join(" ") : "—";

  return (
    <>
      <BackHeader back={<BackLink href={`/calendar?d=${localDate}`} label={t("back")} />} title={t("title")} />
      <main className="flex flex-col gap-3.5 px-5 pb-6 pt-2">
        <div className="flex flex-col gap-1.5 rounded-2xl bg-white p-4">
          <Link href={`/clients/${data.client_id}`} className="text-[22px] font-extrabold tracking-[-0.01em] text-ink underline-offset-4 hover:underline">
            {clientName}
          </Link>
          <span className="text-base font-bold">{entry.title}</span>
          <span className="text-sm text-muted">{entry.subtitle}</span>
          {data.note && <span className="mt-1 whitespace-pre-line text-sm">{data.note}</span>}
        </div>

        <AppointmentActions
          key={`${data.status}|${data.starts_at}`}
          appointmentId={data.id}
          status={data.status}
          started={started}
          localDate={localDate}
          today={todayInWarsaw()}
        />

        <h2 className="mt-1 text-[17px] font-extrabold">{t("history")}</h2>
        <ul className="flex flex-col rounded-2xl bg-white px-4">
          {entry.changes.map((line, i) => (
            <li key={i} className={`py-3 text-sm ${i > 0 ? "border-t border-chip" : ""}`}>
              {line}
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
