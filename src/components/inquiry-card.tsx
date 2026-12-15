"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { setInquiryNextAction, setInquiryStatus } from "@/lib/inquiry-actions";
import {
  LOST_REASONS,
  STATUSES,
  type InquirySource,
  type InquiryStatus,
  type LostReason,
} from "@/lib/inquiry";

// Одне звернення в картці клієнтки.
//   * Статус — кнопками, один дотик = збережено. «Втрачено» спершу питає причину (база без неї не прийме).
//   * Наступна дія — день кнопками («Сьогодні», «Завтра»…) або дата + коротка нотатка.
// Дані приходять з сервера; після дії Server Action робить refresh() і картка отримує нові props.

export type InquiryView = {
  id: string;
  status: InquiryStatus;
  source: InquirySource;
  createdLabel: string; // «15.12» — готовий підпис (Europe/Warsaw), з сервера
  serviceName: string | null;
  message: string | null;
  lostReason: LostReason | null;
  nextActionDate: string | null; // YYYY-MM-DD за Варшавою
  nextActionNote: string | null;
};

const TZ = "Europe/Warsaw";
const QUICK_DAYS = [0, 1, 3, 7] as const;

// Сьогоднішня дата за Варшавою: en-CA дає саме формат YYYY-MM-DD
function todayWarsaw(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const chip = (active: boolean) =>
  `h-10 shrink-0 rounded-full px-4 text-sm font-bold whitespace-nowrap disabled:opacity-60 ${
    active ? "bg-ink text-white" : "border border-line bg-white text-muted"
  }`;

export function InquiryCard({ inquiry }: { inquiry: InquiryView }) {
  const t = useTranslations("InquiryCard");
  const tInquiry = useTranslations("Inquiry");
  const locale = useLocale();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const [askLostReason, setAskLostReason] = useState(false);
  const [editingNext, setEditingNext] = useState(false);
  const [nextDate, setNextDate] = useState("");
  const [nextNote, setNextNote] = useState("");

  const run = (action: () => Promise<{ ok: boolean }>, onOk?: () => void) => {
    setFailed(false);
    startTransition(async () => {
      const result = await action();
      if (result.ok) onOk?.();
      else setFailed(true);
    });
  };

  const formatDay = (isoDate: string) =>
    new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long", timeZone: TZ }).format(
      new Date(`${isoDate}T12:00:00Z`),
    );

  const pickStatus = (status: InquiryStatus) => {
    if (status === "lost") {
      setAskLostReason(true); // спершу причина
      return;
    }
    setAskLostReason(false);
    if (status !== inquiry.status) run(() => setInquiryStatus(inquiry.id, status));
  };

  const pickLostReason = (reason: LostReason) =>
    run(() => setInquiryStatus(inquiry.id, "lost", reason), () => setAskLostReason(false));

  const openNextEditor = () => {
    setNextDate(inquiry.nextActionDate ?? addDays(todayWarsaw(), 1));
    setNextNote(inquiry.nextActionNote ?? "");
    setEditingNext(true);
  };

  const saveNext = () =>
    run(() => setInquiryNextAction(inquiry.id, nextDate, nextNote), () => setEditingNext(false));

  const clearNext = () => run(() => setInquiryNextAction(inquiry.id, null, ""));

  const showLostReasons = askLostReason || inquiry.status === "lost";
  const canHaveNextAction = inquiry.status !== "lost" && inquiry.status !== "closed";

  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-white p-4" aria-busy={pending}>
      {/* Заголовок: джерело, дата, послуга, що питала */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[15px] font-bold">
            {t("title", { source: tInquiry(`source.${inquiry.source}`) })}
          </span>
          <span className="text-[13px] font-bold text-muted">{inquiry.createdLabel}</span>
        </div>
        {inquiry.serviceName && <span className="text-sm">{inquiry.serviceName}</span>}
        {inquiry.message && <span className="text-[13px] text-muted">{inquiry.message}</span>}
      </div>

      {/* Статус */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-bold uppercase tracking-[0.05em] text-muted">{t("status")}</span>
        <div role="group" aria-label={t("status")} className="flex flex-wrap gap-2">
          {STATUSES.map((s) => {
            const active = askLostReason ? s === "lost" : s === inquiry.status;
            return (
              <button
                key={s}
                type="button"
                disabled={pending}
                aria-pressed={active}
                onClick={() => pickStatus(s)}
                className={chip(active)}
              >
                {tInquiry(`status.${s}`)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Причина втрати */}
      {showLostReasons && (
        <div className="flex flex-col gap-2 rounded-xl bg-accent-soft p-3">
          <span className="text-sm font-bold text-accent">{t("lostReason")}</span>
          <div role="group" aria-label={t("lostReason")} className="flex flex-wrap gap-2">
            {LOST_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                disabled={pending}
                aria-pressed={inquiry.status === "lost" && inquiry.lostReason === r}
                onClick={() => pickLostReason(r)}
                className={chip(inquiry.status === "lost" && inquiry.lostReason === r)}
              >
                {tInquiry(`lostReason.${r}`)}
              </button>
            ))}
          </div>
          {askLostReason && inquiry.status !== "lost" && (
            <button
              type="button"
              onClick={() => setAskLostReason(false)}
              className="self-start py-1 text-sm font-bold text-muted"
            >
              {t("cancel")}
            </button>
          )}
        </div>
      )}

      {/* Наступна дія */}
      {canHaveNextAction && !editingNext && (
        inquiry.nextActionDate ? (
          <div className="flex flex-col gap-2 rounded-xl bg-canvas p-3">
            <span className="text-xs font-bold uppercase tracking-[0.05em] text-muted">{t("nextAction")}</span>
            <span className="text-[15px] font-bold">
              {formatDay(inquiry.nextActionDate)}
              {inquiry.nextActionNote && <span className="font-semibold"> · {inquiry.nextActionNote}</span>}
            </span>
            <div className="flex gap-4">
              <button type="button" disabled={pending} onClick={openNextEditor} className="py-1 text-sm font-bold text-accent">
                {t("change")}
              </button>
              <button type="button" disabled={pending} onClick={clearNext} className="py-1 text-sm font-bold text-muted">
                {t("clear")}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" disabled={pending} onClick={openNextEditor} className="self-start py-1 text-sm font-bold text-accent">
            + {t("addNextAction")}
          </button>
        )
      )}

      {canHaveNextAction && editingNext && (
        <div className="flex flex-col gap-3 rounded-xl bg-canvas p-3">
          <span className="text-xs font-bold uppercase tracking-[0.05em] text-muted">{t("nextAction")}</span>
          <div role="group" aria-label={t("when")} className="flex flex-wrap gap-2">
            {QUICK_DAYS.map((days) => {
              const value = addDays(todayWarsaw(), days);
              return (
                <button
                  key={days}
                  type="button"
                  aria-pressed={nextDate === value}
                  onClick={() => setNextDate(value)}
                  className={chip(nextDate === value)}
                >
                  {t(`quick.${days}`)}
                </button>
              );
            })}
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">{t("date")}</span>
            <input
              type="date"
              value={nextDate}
              min={todayWarsaw()}
              onChange={(e) => setNextDate(e.target.value)}
              className="h-12 w-full rounded-xl border border-line bg-white px-4 text-base outline-none focus:border-accent"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">{t("whatToDo")}</span>
            <input
              value={nextNote}
              onChange={(e) => setNextNote(e.target.value)}
              maxLength={500}
              placeholder={t("whatToDoHint")}
              className="h-12 w-full rounded-xl border border-line bg-white px-4 text-base outline-none focus:border-accent"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending || !nextDate}
              onClick={saveNext}
              className="h-11 flex-1 rounded-xl bg-ink text-sm font-bold text-white disabled:opacity-60"
            >
              {pending ? t("saving") : t("save")}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setEditingNext(false)}
              className="h-11 rounded-xl border border-line px-4 text-sm font-bold text-muted"
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      )}

      {failed && (
        <p role="alert" className="rounded-xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent">
          {t("failed")}
        </p>
      )}
    </section>
  );
}
