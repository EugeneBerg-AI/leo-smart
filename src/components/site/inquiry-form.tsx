"use client";

import { startTransition, useActionState, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { submitPublicInquiry } from "@/lib/public-inquiry-actions";
import { TurnstileWidget, type TurnstileControl } from "@/components/site/turnstile-widget";
import {
  FORM_DAYS,
  FORM_PARTS,
  LIMITS,
  type FormDay,
  type FormPart,
  type PublicInquiryState,
} from "@/lib/public-inquiry";

// Публічна форма заявки.
//
// * Поля керовані (useState), а форма відправляється через onSubmit + startTransition, а не <form action>:
//   з <form action> React 19 після відповіді сервера скидає форму (form.reset) — текстові поля
//   він відновлює зі стану, а галочки ні (на екрані порожня, у стані «так»). Перевірено 15.12.
// * Ключ ідемпотентності створюється при ПЕРШІЙ відправці й лишається тим самим для повторів
//   (подвійний дотик, повтор після збою мережі) — база запише заявку один раз.
//   Нова заявка («Надіслати ще одну») — новий компонент і новий ключ.
// * UTM беруться з адреси сторінки в момент відправки (сторінка лишається статичною).
// * Поле «website» — пастка для ботів: людина його не бачить.
// * Turnstile: токен додається при відправці. Якщо сервер дійшов до перевірки «не робот» і далі
//   (помилка captcha / server), токен уже використано — беремо новий (reset). Помилки полів
//   і rate limit трапляються ДО перевірки, тож токен лишається чинним.
//   turnstileSiteKey = null (ключ не задано, розробка) — віджета немає.

type Texts = {
  formCheckbox: string;
  formCheckboxLink: string;
  marketingCheckbox: string;
  formNotice: string;
};

type Props = {
  services: { id: string; name: string }[];
  texts: Texts;
  turnstileSiteKey: string | null;
  turnstileAction: string;
};

const initialState: PublicInquiryState = { ok: false, errors: {}, formError: null };

const fieldClass =
  "h-12 w-full rounded-xl border bg-white px-4 text-base outline-none focus:border-accent";

export function InquiryForm(props: Props) {
  // Лічильник = key: «Надіслати ще одну» створює форму з нуля (новий стан і новий ключ)
  const [round, setRound] = useState(0);
  return <FormRound key={round} {...props} onAgain={() => setRound((r) => r + 1)} />;
}

function FormRound({
  services,
  texts,
  turnstileSiteKey,
  turnstileAction,
  onAgain,
}: Props & { onAgain: () => void }) {
  const t = useTranslations("PublicForm");
  const locale = useLocale();
  const keyRef = useRef<string | null>(null);
  const tokenRef = useRef("");
  const turnstileRef = useRef<TurnstileControl | null>(null);

  const [state, formAction, pending] = useActionState(
    async (prev: PublicInquiryState, formData: FormData) => {
      keyRef.current ??= crypto.randomUUID();
      formData.set("idempotency_key", keyRef.current);
      const params = new URLSearchParams(window.location.search);
      for (const name of ["utm_source", "utm_medium", "utm_campaign"]) {
        const value = params.get(name);
        if (value) formData.set(name, value.slice(0, LIMITS.utm));
      }
      formData.set("turnstile_token", tokenRef.current);
      const result = await submitPublicInquiry(prev, formData);
      if (result.formError === "captcha" || result.formError === "server") {
        turnstileRef.current?.reset();
      }
      return result;
    },
    initialState,
  );

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [days, setDays] = useState<FormDay[]>([]);
  const [parts, setParts] = useState<FormPart[]>([]);
  const [message, setMessage] = useState("");
  const [instagram, setInstagram] = useState("");
  const [consent, setConsent] = useState(false);
  const [marketing, setMarketing] = useState(false);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return; // подвійний дотик — одна відправка (повтор усе одно захищений ключем)
    const formData = new FormData(e.currentTarget);
    startTransition(() => formAction(formData));
  }

  if (state.ok) {
    return (
      <div className="rounded-2xl bg-white p-6 text-center" role="status">
        <div className="text-[22px] font-extrabold">{t("thanksTitle")}</div>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">{t("thanksText")}</p>
        <button type="button" onClick={onAgain} className="mt-5 text-[15px] font-bold text-accent underline">
          {t("again")}
        </button>
      </div>
    );
  }

  const err = state.errors;
  const border = (bad?: boolean) => (bad ? "border-accent" : "border-line");
  const [before, after] = texts.formCheckbox.split("{link}");

  function toggle<T extends string>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  }

  const chip = (active: boolean) =>
    `h-10 rounded-xl px-3.5 text-[14px] font-bold ${active ? "bg-ink text-white" : "bg-white text-ink border border-line"}`;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="locale" value={locale} />

      {/* Пастка для ботів: поза екраном, без фокуса з клавіатури, без автозаповнення */}
      <div aria-hidden="true" className="absolute left-[-10000px] top-auto h-px w-px overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      <Field label={t("name")} error={err.name && t("errors.name")}>
        <input
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="given-name"
          maxLength={LIMITS.name}
          required
          className={`${fieldClass} ${border(err.name)}`}
        />
      </Field>

      <Field label={t("phone")} hint={t("phoneHint")} error={err.phone && t("errors.phone")}>
        <input
          name="phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={40}
          required
          className={`${fieldClass} ${border(err.phone)}`}
        />
      </Field>

      {services.length > 0 && (
        <Field label={t("service")}>
          <select
            name="service_id"
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
            className={`${fieldClass} border-line`}
          >
            <option value="">{t("serviceNone")}</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-semibold text-muted">{t("when")}</legend>
        <p className="-mt-1 text-[13px] text-muted">{t("whenHint")}</p>
        <div className="flex flex-wrap gap-2">
          {FORM_DAYS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={days.includes(d)}
              onClick={() => setDays((list) => toggle(list, d))}
              className={chip(days.includes(d))}
            >
              {t(`days.${d}`)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {FORM_PARTS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={parts.includes(p)}
              onClick={() => setParts((list) => toggle(list, p))}
              className={chip(parts.includes(p))}
            >
              {t(`parts.${p}`)}
            </button>
          ))}
        </div>
        {days.map((d) => (
          <input key={d} type="hidden" name="days" value={d} />
        ))}
        {parts.map((p) => (
          <input key={p} type="hidden" name="parts" value={p} />
        ))}
      </fieldset>

      <Field label={t("message")} hint={t("messageHint")} error={err.message && t("errors.message")}>
        <textarea
          name="message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          maxLength={LIMITS.message}
          className={`w-full rounded-xl border bg-white px-4 py-3 text-base outline-none focus:border-accent ${border(err.message)}`}
        />
      </Field>

      <Field label={t("instagram")} hint={t("instagramHint")} error={err.instagram && t("errors.instagram")}>
        <input
          name="instagram"
          value={instagram}
          onChange={(e) => setInstagram(e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={LIMITS.instagram}
          className={`${fieldClass} ${border(err.instagram)}`}
        />
      </Field>

      <div className="flex flex-col gap-3">
        <label className="flex gap-3 text-[14px] leading-snug">
          <input
            type="checkbox"
            name="consent"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-[#8a4f3a]"
          />
          <span>
            {before}
            <Link href="/privacy" target="_blank" className="font-bold text-accent underline">
              {texts.formCheckboxLink}
            </Link>
            {after}
          </span>
        </label>
        {err.consent && (
          <p role="alert" className="-mt-1 pl-8 text-[13px] font-semibold text-accent">
            {t("errors.consent")}
          </p>
        )}

        <label className="flex gap-3 text-[14px] leading-snug text-muted">
          <input
            type="checkbox"
            name="marketing"
            checked={marketing}
            onChange={(e) => setMarketing(e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-[#8a4f3a]"
          />
          <span>{texts.marketingCheckbox}</span>
        </label>
      </div>

      {turnstileSiteKey && (
        <TurnstileWidget
          siteKey={turnstileSiteKey}
          action={turnstileAction}
          language={locale}
          onToken={(token) => {
            tokenRef.current = token;
          }}
          controlRef={turnstileRef}
        />
      )}

      {state.formError && (
        <p role="alert" className="rounded-xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent">
          {t(`errors.${state.formError}`)}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-xl bg-ink text-base font-bold text-white disabled:opacity-60"
      >
        {pending ? t("submitting") : t("submit")}
      </button>

      <p className="text-[12px] leading-relaxed text-muted">
        {texts.formNotice}{" "}
        <Link href="/privacy" className="underline">
          →
        </Link>
      </p>
    </form>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | false;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-muted">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="text-[13px] font-semibold text-accent">
          {error}
        </span>
      ) : (
        hint && <span className="text-[12px] text-muted">{hint}</span>
      )}
    </label>
  );
}
