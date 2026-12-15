"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { setAppointmentOutcome, type AppointmentError } from "@/lib/appointment-actions";

// Один минулий запис без підсумку на екрані «Сьогодні»:
// «Вчора · 10:00 · Ім'я · Послуга» + «Завершено» / «Не прийшла» — один дотик.
// Після успіху Server Action робить refresh(): сервер перемальовує «Сьогодні», і рядок зникає
// (unmarked_appointments повертає лише 'scheduled'). Помилку виправити можна на екрані запису.

type Props = { appointmentId: string; when: string; name: string; service: string };

export function UnmarkedVisit({ appointmentId, when, name, service }: Props) {
  const t = useTranslations("Appointment");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<AppointmentError | null>(null);

  const mark = (status: "completed" | "no_show") => {
    setError(null);
    startTransition(async () => {
      const result = await setAppointmentOutcome(appointmentId, status);
      if (!result.ok) setError(result.error);
    });
  };

  return (
    <div className="flex flex-col gap-2.5 rounded-[14px] bg-white p-3.5" aria-busy={pending}>
      <Link href={`/appointments/${appointmentId}`} className="flex flex-col gap-0.5">
        <span className="text-[13px] font-bold text-muted">{when}</span>
        <span className="truncate text-[15px] font-bold">{name}</span>
        <span className="truncate text-[13px] text-muted">{service}</span>
      </Link>
      {error && (
        <p role="alert" className="rounded-xl bg-accent-soft px-3 py-2 text-[13px] font-semibold text-accent">
          {t(`errors.${error}`)}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => mark("completed")}
          className="h-11 rounded-xl bg-ink text-sm font-bold text-white disabled:opacity-60"
        >
          {t("markCompleted")}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => mark("no_show")}
          className="h-11 rounded-xl border border-line bg-white text-sm font-bold disabled:opacity-60"
        >
          {t("markNoShow")}
        </button>
      </div>
    </div>
  );
}
