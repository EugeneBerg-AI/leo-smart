"use client";

import { useEffect, useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  createAppointment,
  findClients,
  findOpenInquiry,
  type AppointmentError,
  type ClientOption,
} from "@/lib/appointment-actions";
import type { BookingService, Conflict, OpenInquiry } from "@/lib/appointments";
import { DAY_END_HOUR, DAY_START_HOUR, addDays, dateForLabel, weekdayIndex } from "@/lib/calendar";

// Форма нового запису. Мінімум дотиків:
//   з картки:     послуга → день → час → «Зберегти»;
//   з календаря:  клієнтка (пошук) → послуга → «Зберегти» (день і час уже з вільної півгодини).
// Тривалість і ціна підставляються з послуги; «Змінити» — для винятків.
// Відкрите звернення клієнтки обирається автоматично (база переведе його в «Записалась»).
// Перетин перевіряє база; форма лише показує, з ким саме перетин, і лишається заповненою.

type Props = {
  services: BookingService[];
  initialClient: { id: string; name: string } | null;
  initialInquiry: OpenInquiry | null;
  initialDate: string | null;
  initialTime: string | null;
  today: string;
};

const label = "text-xs font-bold uppercase tracking-[0.05em] text-muted";
const field = "h-12 w-full rounded-xl border border-line bg-white px-4 text-base outline-none focus:border-accent";
const chip = (active: boolean) =>
  `h-10 shrink-0 rounded-full px-4 text-sm font-bold whitespace-nowrap ${
    active ? "bg-ink text-white" : "border border-line bg-white text-muted"
  }`;

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function AppointmentForm({ services, initialClient, initialInquiry, initialDate, initialTime, today }: Props) {
  const t = useTranslations("AppointmentForm");
  const format = useFormatter();
  const router = useRouter();

  const [client, setClient] = useState(initialClient);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ClientOption[]>([]);
  const [searching, startSearch] = useTransition();

  const [inquiry, setInquiry] = useState<OpenInquiry | null>(initialInquiry);
  const [linkInquiry, setLinkInquiry] = useState(true);

  const initialService = services.find((s) => s.id === initialInquiry?.serviceId) ?? null;
  const [serviceId, setServiceId] = useState(initialService?.id ?? "");
  const [duration, setDuration] = useState(initialService ? String(initialService.durationMin) : "");
  const [price, setPrice] = useState(initialService ? String(initialService.pricePln) : "");
  const [showExtra, setShowExtra] = useState(false);

  const [date, setDate] = useState(initialDate ?? today);
  const [time, setTime] = useState(initialTime ?? "");
  const [note, setNote] = useState("");

  const [error, setError] = useState<AppointmentError | null>(null);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [pending, startSave] = useTransition();

  const service = services.find((s) => s.id === serviceId) ?? null;

  // Пошук клієнтки з невеликою затримкою (не на кожну літеру)
  useEffect(() => {
    if (client || query.trim().length < 2) return;
    const timer = setTimeout(() => {
      startSearch(async () => setResults(await findClients(query)));
    }, 250);
    return () => clearTimeout(timer);
  }, [query, client]);

  const pickClient = (c: ClientOption) => {
    setClient({ id: c.id, name: c.name });
    setResults([]);
    setQuery("");
    setLinkInquiry(true);
    startSearch(async () => {
      const open = await findOpenInquiry(c.id);
      setInquiry(open);
      const s = services.find((x) => x.id === open?.serviceId);
      if (s && !serviceId) pickService(s);
    });
  };

  const pickService = (s: BookingService) => {
    setServiceId(s.id);
    setDuration(String(s.durationMin));
    setPrice(String(s.pricePln));
    setError(null);
  };

  // Підказка (не заборона): неділя або поза 10:00–21:00
  const durationMin = Number(duration) || service?.durationMin || 0;
  const outsideHours =
    Boolean(time) &&
    (weekdayIndex(date) === 6 ||
      toMinutes(time) < DAY_START_HOUR * 60 ||
      toMinutes(time) + durationMin > DAY_END_HOUR * 60);

  const canSave = Boolean(client && service && date && time) && !pending;

  const save = () => {
    if (!client || !service || !time) return;
    setError(null);
    setConflict(null);
    const d = Number(duration);
    const p = Number(price.replace(",", "."));
    startSave(async () => {
      const result = await createAppointment({
        clientId: client.id,
        serviceId: service.id,
        date,
        time,
        inquiryId: linkInquiry && inquiry ? inquiry.id : null,
        durationMin: duration && d !== service.durationMin ? d : null,
        pricePln: price && p !== service.pricePln ? p : null,
        note,
      });
      if (result.ok) {
        router.push({ pathname: "/calendar", query: { d: date, v: "day" } });
      } else {
        setError(result.error);
        setConflict(result.conflict ?? null);
      }
    });
  };

  const tomorrow = addDays(today, 1);

  return (
    <div className="flex flex-col gap-5" aria-busy={pending}>
      {/* Клієнтка */}
      <section className="flex flex-col gap-2">
        <span className={label}>{t("client")}</span>
        {client ? (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-white px-4 py-3">
            <span className="min-w-0 truncate text-base font-bold">{client.name}</span>
            {!initialClient && (
              <button
                type="button"
                onClick={() => {
                  setClient(null);
                  setInquiry(null);
                }}
                className="h-9 shrink-0 px-2 text-sm font-bold text-accent"
              >
                {t("change")}
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("client")}
              autoComplete="off"
              className={field}
            />
            {results.length > 0 && (
              <ul className="flex flex-col rounded-xl bg-white px-4">
                {results.map((c, i) => (
                  <li key={c.id} className={i > 0 ? "border-t border-chip" : undefined}>
                    <button type="button" onClick={() => pickClient(c)} className="flex w-full flex-col items-start gap-0.5 py-3 text-left">
                      <span className="text-[15px] font-bold">{c.name}</span>
                      {c.phone && <span className="text-[13px] text-muted">{c.phone}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!searching && query.trim().length >= 2 && results.length === 0 && (
              <span className="text-sm text-muted">{t("noClients")}</span>
            )}
          </div>
        )}
        {client && inquiry && (
          <label className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 text-sm">
            <input
              type="checkbox"
              checked={linkInquiry}
              onChange={(e) => setLinkInquiry(e.target.checked)}
              className="h-5 w-5 accent-[var(--color-accent)]"
            />
            <span>
              {t("linkInquiry", {
                date: format.dateTime(new Date(inquiry.createdAt), { day: "2-digit", month: "2-digit" }),
              })}
            </span>
          </label>
        )}
      </section>

      {/* Послуга */}
      <section className="flex flex-col gap-2">
        <span className={label}>{t("service")}</span>
        <div role="group" aria-label={t("service")} className="flex flex-wrap gap-2">
          {services.map((s) => (
            <button key={s.id} type="button" aria-pressed={serviceId === s.id} onClick={() => pickService(s)} className={chip(serviceId === s.id)}>
              {s.name}
            </button>
          ))}
        </div>
        {service && (
          <div className="flex items-center justify-between gap-3 text-sm text-muted">
            <span>
              {t("durationPrice", { minutes: Number(duration) || service.durationMin, price: price || service.pricePln })}
            </span>
            <button type="button" onClick={() => setShowExtra((v) => !v)} className="h-9 px-2 font-bold text-accent">
              {t("change")}
            </button>
          </div>
        )}
        {service && showExtra && (
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-muted">{t("duration")}</span>
              <input type="number" inputMode="numeric" min={5} max={720} step={15} value={duration} onChange={(e) => setDuration(e.target.value)} className={field} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-muted">{t("price")}</span>
              <input type="text" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={field} />
            </label>
          </div>
        )}
      </section>

      {/* День і час */}
      <section className="flex flex-col gap-2">
        <span className={label}>{t("when")}</span>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={date === today} onClick={() => setDate(today)} className={chip(date === today)}>
            {t("today")}
          </button>
          <button type="button" aria-pressed={date === tomorrow} onClick={() => setDate(tomorrow)} className={chip(date === tomorrow)}>
            {t("tomorrow")}
          </button>
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            aria-label={t("date")}
            className={field}
          />
          <input
            type="time"
            step={900}
            value={time}
            onChange={(e) => setTime(e.target.value)}
            aria-label={t("time")}
            className={`${field} w-32`}
          />
        </div>
        <span className="text-sm text-muted">
          {format.dateTime(dateForLabel(date), { weekday: "long", day: "numeric", month: "long" })}
        </span>
        {outsideHours && <span className="text-sm font-semibold text-accent">{t("outsideHours")}</span>}
      </section>

      {/* Нотатка */}
      <label className="flex flex-col gap-1.5">
        <span className={label}>{t("note")}</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={4000} className="w-full rounded-xl border border-line bg-white px-4 py-3 text-base outline-none focus:border-accent" />
      </label>

      {error && (
        <p role="alert" className="rounded-xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent">
          {error === "overlap"
            ? conflict
              ? t("errors.overlapWith", conflict)
              : t("errors.overlap")
            : t(`errors.${error}`)}
        </p>
      )}

      <button type="button" disabled={!canSave} onClick={save} className="h-12 rounded-xl bg-ink text-base font-bold text-white disabled:opacity-50">
        {pending ? t("saving") : t("save")}
      </button>
    </div>
  );
}
