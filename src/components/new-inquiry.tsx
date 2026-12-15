"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { createInquiry } from "@/lib/inquiry-actions";
import { MANUAL_SOURCES, type InquirySource } from "@/lib/inquiry";

// «+ Нове звернення» в картці: клієнтка написала знову.
// Мінімум дотиків: джерело (обов'язково) → за бажанням послуга й що питала → «Зберегти».
// initialOpen — прийшли з «Сьогодні» → «+ Звернення»: форма відкрита й прокручена в поле зору.
export function NewInquiry({
  clientId,
  services,
  initialOpen = false,
}: {
  clientId: string;
  services: { id: string; name: string }[];
  initialOpen?: boolean;
}) {
  const t = useTranslations("InquiryCard");
  const tForm = useTranslations("ClientForm");
  const tInquiry = useTranslations("Inquiry");
  const [open, setOpen] = useState(initialOpen);
  const formRef = useRef<HTMLElement>(null);
  const [source, setSource] = useState<InquirySource | "">("");
  const [serviceId, setServiceId] = useState("");
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (initialOpen) formRef.current?.scrollIntoView({ block: "center" });
  }, [initialOpen]);

  const reset = () => {
    setOpen(false);
    setSource("");
    setServiceId("");
    setMessage("");
    setFailed(false);
  };

  const save = () => {
    if (!source) return;
    setFailed(false);
    startTransition(async () => {
      const result = await createInquiry(clientId, source, serviceId, message);
      if (result.ok) reset();
      else setFailed(true);
    });
  };

  const chip = (active: boolean) =>
    `h-10 shrink-0 rounded-full px-4 text-sm font-bold whitespace-nowrap ${
      active ? "bg-ink text-white" : "border border-line bg-white text-muted"
    }`;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-11 rounded-xl border border-line bg-white text-sm font-bold text-accent"
      >
        + {t("newInquiry")}
      </button>
    );
  }

  return (
    <section ref={formRef} className="flex flex-col gap-3 rounded-2xl bg-white p-4" aria-busy={pending}>
      <span className="text-[15px] font-bold">{t("newInquiry")}</span>
      <span className="text-xs font-bold uppercase tracking-[0.05em] text-muted">{tForm("source")}</span>
      <div role="group" aria-label={tForm("source")} className="flex flex-wrap gap-2">
        {MANUAL_SOURCES.map((s) => (
          <button key={s} type="button" aria-pressed={source === s} onClick={() => setSource(s)} className={chip(source === s)}>
            {tInquiry(`source.${s}`)}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-muted">{tForm("service")}</span>
        <select
          value={serviceId}
          onChange={(e) => setServiceId(e.target.value)}
          className="h-12 w-full appearance-none rounded-xl border border-line bg-white px-4 text-base outline-none focus:border-accent"
        >
          <option value="">{tForm("serviceUnknown")}</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-muted">{tForm("message")}</span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={2}
          maxLength={4000}
          className="w-full rounded-xl border border-line bg-white px-4 py-3 text-base outline-none focus:border-accent"
        />
      </label>
      {failed && (
        <p role="alert" className="rounded-xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent">
          {t("failed")}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending || !source}
          onClick={save}
          className="h-11 flex-1 rounded-xl bg-ink text-sm font-bold text-white disabled:opacity-60"
        >
          {pending ? t("saving") : t("save")}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={reset}
          className="h-11 rounded-xl border border-line px-4 text-sm font-bold text-muted"
        >
          {t("cancel")}
        </button>
      </div>
    </section>
  );
}
