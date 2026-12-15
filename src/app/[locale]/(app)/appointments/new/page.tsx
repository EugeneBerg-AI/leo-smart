import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { BackHeader } from "@/components/screen-header";
import { BackLink } from "@/components/back-link";
import { AppointmentForm } from "@/components/appointment-form";
import { getStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isIsoDate, todayInWarsaw } from "@/lib/calendar";
import { getBookingServices, getLatestOpenInquiry } from "@/lib/appointments";

// «Новий запис». Відкривається:
//   * з картки клієнтки — ?client=<id>          (клієнтка вже обрана);
//   * з календаря       — ?date=YYYY-MM-DD[&time=HH:MM]  (день і, з вільної півгодини, час).
// Сервер готує все, що відомо наперед (послуги, клієнтка, її відкрите звернення),
// решту Ірина обирає дотиками у формі.

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function NewAppointmentPage({ searchParams }: { searchParams: SearchParams }) {
  const t = useTranslations("AppointmentForm");
  return (
    <Suspense fallback={<div aria-busy="true" aria-label={t("title")} className="h-96" />}>
      <NewAppointment searchParams={searchParams} />
    </Suspense>
  );
}

async function NewAppointment({ searchParams }: { searchParams: SearchParams }) {
  await getStaff();
  const params = await searchParams;
  const locale = await getLocale();
  const t = await getTranslations("AppointmentForm");

  const rawClient = first(params.client);
  const clientId = rawClient && UUID.test(rawClient) ? rawClient : null;
  const rawDate = first(params.date);
  const date = isIsoDate(rawDate) ? rawDate : null;
  const rawTime = first(params.time);
  const time = rawTime && TIME.test(rawTime) ? rawTime : null;

  const supabase = await createClient();
  const [services, clientRow, inquiry] = await Promise.all([
    getBookingServices(locale),
    clientId
      ? supabase.from("clients").select("id, first_name, last_name").eq("id", clientId).maybeSingle()
      : Promise.resolve(null),
    clientId ? getLatestOpenInquiry(clientId) : Promise.resolve(null),
  ]);
  if (clientRow?.error) {
    console.error("new appointment: client lookup failed", clientRow.error.code);
    throw new Error("Client lookup failed");
  }
  const client = clientRow?.data
    ? { id: clientRow.data.id, name: [clientRow.data.first_name, clientRow.data.last_name].filter(Boolean).join(" ") }
    : null;

  // «Назад» — туди, звідки прийшли
  const back = client ? `/clients/${client.id}` : `/calendar?d=${date ?? todayInWarsaw()}`;

  return (
    <>
      <BackHeader back={<BackLink href={back} label={t("back")} />} title={t("title")} />
      <main className="px-5 pb-6 pt-2">
        {/* key: Next 16 зберігає стан клієнтських компонентів між переходами на той самий маршрут —
            без key форма показала б клієнтку й послугу з попереднього запису. Нові параметри
            або нові дані з сервера (звернення вже «Записалась») → нова, чиста форма. */}
        <AppointmentForm
          key={`${client?.id ?? ""}|${inquiry?.id ?? ""}|${date ?? ""}|${time ?? ""}`}
          services={services}
          initialClient={client}
          initialInquiry={inquiry}
          initialDate={date}
          initialTime={time}
          today={todayInWarsaw()}
        />
      </main>
    </>
  );
}
