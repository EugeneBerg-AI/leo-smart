"use client";

import { useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import {
  cancelAppointment,
  rescheduleAppointment,
  setAppointmentOutcome,
  type AppointmentError,
  type AppointmentResult,
} from "@/lib/appointment-actions";
import type { Conflict } from "@/lib/appointments";
import type { AppointmentStatus } from "@/lib/appointment-history";
import { addDays, dateForLabel } from "@/lib/calendar";

// Дії з записом — кожна в кілька дотиків:
//   Перенести:   день (Сьогодні / Завтра / дата) → час → [причина кнопкою] → «Зберегти»;
//   Скасувати:   хто (Клієнтка / Студія) → причина кнопкою (або свій текст) → «Скасувати запис»;
//   Завершено / Не прийшла — один дотик (кнопки лише після початку запису; можна виправити).
// Правила (перетин, лише запланований, лише після початку) перевіряє база.

type Props = {
  appointmentId: string;
  status: AppointmentStatus;
  started: boolean;
  localDate: string;
  today: string;
};

const RESCHEDULE_REASONS = ["clientAsked", "studio"] as const;
const CANCEL_REASONS = ["sick", "plans", "timing", "other"] as const;

const label = "text-xs font-bold uppercase tracking-[0.05em] text-muted";
const field = "h-12 w-full rounded-xl border border-line bg-white px-4 text-base outline-none focus:border-accent";
const chip = (active: boolean) =>
  `h-10 shrink-0 rounded-full px-4 text-sm font-bold whitespace-nowrap ${
    active ? "bg-ink text-white" : "border border-line bg-white text-muted"
  }`;
const secondary = "h-11 rounded-xl border border-line bg-white text-sm font-bold";

export function AppointmentActions({ appointmentId, status, started, localDate, today }: Props) {
  const t = useTranslations("Appointment");
  const tForm = useTranslations("AppointmentForm");
  const format = useFormatter();
  const [mode, setMode] = useState<"idle" | "reschedule" | "cancel">("idle");
  const [pending, startAction] = useTransition();
  const [error, setError] = useState<AppointmentError | null>(null);
  const [conflict, setConflict] = useState<Conflict | null>(null);

  // Перенесення
  const [date, setDate] = useState(localDate);
  const [time, setTime] = useState("");
  const [moveReason, setMoveReason] = useState("");

  // Скасування
  const [cancelledBy, setCancelledBy] = useState<"client" | "studio" | "">("");
  const [cancelReason, setCancelReason] = useState<(typeof CANCEL_REASONS)[number] | "">("");
  const [otherText, setOtherText] = useState("");

  const run = (action: () => Promise<AppointmentResult>) => {
    setError(null);
    setConflict(null);
    startAction(async () => {
      const result = await action();
      if (!result.ok) {
        setError(result.error);
        setConflict(result.conflict ?? null);
      }
      // успіх: сервер перемалює екран (refresh), панель скинеться через key
    });
  };

  const close = () => {
    setMode("idle");
    setError(null);
    setConflict(null);
  };

  const errorBox = error && (
    <p role="alert" className="rounded-xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent">
      {error === "overlap"
        ? conflict
          ? tForm("errors.overlapWith", conflict)
          : tForm("errors.overlap")
        : t(`errors.${error}`)}
    </p>
  );

  if (status === "cancelled") return null;

  // Завершений / неявка — лише виправлення помилки
  if (status !== "scheduled") {
    const other = status === "completed" ? "no_show" : "completed";
    return (
      <div className="flex flex-col gap-2">
        <button type="button" disabled={pending} onClick={() => run(() => setAppointmentOutcome(appointmentId, other))} className={`${secondary} text-muted`}>
          {t("switchTo", { status: t(`status.${other}`) })}
        </button>
        {errorBox}
      </div>
    );
  }

  if (mode === "reschedule") {
    const tomorrow = addDays(today, 1);
    return (
      <section className="flex flex-col gap-3 rounded-2xl bg-white p-4" aria-busy={pending}>
        <span className="text-[15px] font-bold">{t("reschedule")}</span>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={date === today} onClick={() => setDate(today)} className={chip(date === today)}>
            {tForm("today")}
          </button>
          <button type="button" aria-pressed={date === tomorrow} onClick={() => setDate(tomorrow)} className={chip(date === tomorrow)}>
            {tForm("tomorrow")}
          </button>
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label={tForm("date")} className={field} />
          <input type="time" step={900} value={time} onChange={(e) => setTime(e.target.value)} aria-label={tForm("time")} className={`${field} w-32`} />
        </div>
        <span className="text-sm text-muted">{format.dateTime(dateForLabel(date), { weekday: "long", day: "numeric", month: "long" })}</span>
        <span className={label}>{t("reason")}</span>
        <div className="flex flex-wrap gap-2">
          {RESCHEDULE_REASONS.map((r) => {
            const text = t(`rescheduleReason.${r}`);
            return (
              <button key={r} type="button" aria-pressed={moveReason === text} onClick={() => setMoveReason(moveReason === text ? "" : text)} className={chip(moveReason === text)}>
                {text}
              </button>
            );
          })}
        </div>
        {errorBox}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={pending || !time}
            onClick={() => run(() => rescheduleAppointment(appointmentId, date, time, moveReason))}
            className="h-11 flex-1 rounded-xl bg-ink text-sm font-bold text-white disabled:opacity-50"
          >
            {pending ? tForm("saving") : t("save")}
          </button>
          <button type="button" disabled={pending} onClick={close} className={`${secondary} px-4 text-muted`}>
            {t("back")}
          </button>
        </div>
      </section>
    );
  }

  if (mode === "cancel") {
    const reasonText = cancelReason === "other" ? otherText.trim() : cancelReason ? t(`cancelReason.${cancelReason}`) : "";
    return (
      <section className="flex flex-col gap-3 rounded-2xl bg-white p-4" aria-busy={pending}>
        <span className="text-[15px] font-bold">{t("cancel")}</span>
        <span className={label}>{t("whoCancelled")}</span>
        <div className="flex flex-wrap gap-2">
          {(["client", "studio"] as const).map((w) => (
            <button key={w} type="button" aria-pressed={cancelledBy === w} onClick={() => setCancelledBy(w)} className={chip(cancelledBy === w)}>
              {t(`whoButton.${w}`)}
            </button>
          ))}
        </div>
        <span className={label}>{t("reason")}</span>
        <div className="flex flex-wrap gap-2">
          {CANCEL_REASONS.map((r) => (
            <button key={r} type="button" aria-pressed={cancelReason === r} onClick={() => setCancelReason(r)} className={chip(cancelReason === r)}>
              {t(`cancelReason.${r}`)}
            </button>
          ))}
        </div>
        {cancelReason === "other" && (
          <input
            type="text"
            value={otherText}
            onChange={(e) => setOtherText(e.target.value)}
            maxLength={1000}
            aria-label={t("reason")}
            className={field}
            autoFocus
          />
        )}
        {errorBox}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={pending || !cancelledBy || !reasonText}
            onClick={() => cancelledBy && run(() => cancelAppointment(appointmentId, cancelledBy, reasonText))}
            className="h-11 flex-1 rounded-xl bg-accent text-sm font-bold text-white disabled:opacity-50"
          >
            {pending ? tForm("saving") : t("confirmCancel")}
          </button>
          <button type="button" disabled={pending} onClick={close} className={`${secondary} px-4 text-muted`}>
            {t("back")}
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {started && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={pending} onClick={() => run(() => setAppointmentOutcome(appointmentId, "completed"))} className="h-11 rounded-xl bg-ink text-sm font-bold text-white">
            {t("markCompleted")}
          </button>
          <button type="button" disabled={pending} onClick={() => run(() => setAppointmentOutcome(appointmentId, "no_show"))} className={`${secondary} text-accent`}>
            {t("markNoShow")}
          </button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setMode("reschedule")} className={secondary}>
          {t("reschedule")}
        </button>
        <button type="button" onClick={() => setMode("cancel")} className={`${secondary} text-accent`}>
          {t("cancel")}
        </button>
      </div>
      {errorBox}
    </div>
  );
}
