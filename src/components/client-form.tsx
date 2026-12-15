"use client";

import { useActionState, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { saveClient, type ClientFormState } from "@/lib/client-actions";
import { LANGS, MANUAL_SOURCES, type ClientLang, type InquirySource } from "@/lib/inquiry";

// Форма клієнтки: створення (з першим зверненням) і редагування.
// Поля — керовані (useState): React 19 очищає неконтрольовані поля після action,
// а при помилці чи попередженні про дублікат Ірина не повинна набирати все наново.
// Мова й джерело — кнопками (один дотик), значення йдуть у приховані input.

export type ClientFormValues = {
  firstName: string;
  lastName: string;
  phone: string;
  instagram: string;
  facebook: string;
  language: ClientLang | "";
  note: string;
};

type Props = {
  clientId?: string; // є — редагування
  initial?: ClientFormValues;
  services?: { id: string; name: string }[]; // лише для створення (перше звернення)
};

const EMPTY: ClientFormValues = {
  firstName: "",
  lastName: "",
  phone: "",
  instagram: "",
  facebook: "",
  language: "",
  note: "",
};

const initialState: ClientFormState = { errors: {}, formError: null, duplicates: [] };

const fieldClass =
  "h-12 w-full rounded-xl border bg-white px-4 text-base outline-none focus:border-accent";

export function ClientForm({ clientId, initial, services = [] }: Props) {
  const t = useTranslations("ClientForm");
  const tInquiry = useTranslations("Inquiry");
  const tLang = useTranslations("Lang");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(saveClient, initialState);
  const confirmRef = useRef<HTMLInputElement>(null);

  const [v, setV] = useState<ClientFormValues>(initial ?? EMPTY);
  const [source, setSource] = useState<InquirySource | "">("");
  const [serviceId, setServiceId] = useState("");
  const [message, setMessage] = useState("");
  const [showNote, setShowNote] = useState(Boolean(initial?.note));

  // Попередження про дублікат ховаємо, щойно Ірина змінила поля після нього
  // (тоді «Зберегти» знову перевірить контакти). Без useEffect: пам'ятаємо, для якого стану редагували.
  const [editedFor, setEditedFor] = useState<ClientFormState | null>(null);
  const showDuplicates = state.duplicates.length > 0 && editedFor !== state;

  const isNew = !clientId;
  const set = (key: keyof ClientFormValues) => (value: string) => {
    setV((prev) => ({ ...prev, [key]: value }));
    setEditedFor(state);
  };

  const chip = (active: boolean) =>
    `h-10 shrink-0 rounded-full px-4 text-sm font-bold whitespace-nowrap ${
      active ? "bg-ink text-white" : "border border-line bg-white text-muted"
    }`;

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {clientId && <input type="hidden" name="clientId" value={clientId} />}
      <input type="hidden" name="language" value={v.language} />
      <input type="hidden" name="source" value={source} />
      <input ref={confirmRef} type="hidden" name="confirmDuplicate" value="0" />

      <Section>
        <Field label={t("firstName")} error={state.errors.firstName && t(`errors.${state.errors.firstName}`)}>
          <input
            name="firstName"
            value={v.firstName}
            onChange={(e) => set("firstName")(e.target.value)}
            autoComplete="off"
            autoCapitalize="words"
            maxLength={100}
            required
            className={`${fieldClass} ${state.errors.firstName ? "border-accent" : "border-line"}`}
          />
        </Field>
        <Field label={t("lastName")}>
          <input
            name="lastName"
            value={v.lastName}
            onChange={(e) => set("lastName")(e.target.value)}
            autoComplete="off"
            autoCapitalize="words"
            maxLength={100}
            className={`${fieldClass} border-line`}
          />
        </Field>
      </Section>

      <Section title={t("contacts")}>
        <Field
          label={t("phone")}
          hint={t("phoneHint")}
          error={state.errors.phone && t("errors.phone")}
        >
          <input
            name="phone"
            value={v.phone}
            onChange={(e) => set("phone")(e.target.value)}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            className={`${fieldClass} ${state.errors.phone ? "border-accent" : "border-line"}`}
          />
        </Field>
        <Field label="Instagram" hint={t("instagramHint")} error={state.errors.instagram && t("errors.instagram")}>
          <input
            name="instagram"
            value={v.instagram}
            onChange={(e) => set("instagram")(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="off"
            className={`${fieldClass} ${state.errors.instagram ? "border-accent" : "border-line"}`}
          />
        </Field>
        <Field label="Facebook / Messenger" hint={t("facebookHint")} error={state.errors.facebook && t("errors.facebook")}>
          <input
            name="facebook"
            value={v.facebook}
            onChange={(e) => set("facebook")(e.target.value)}
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="off"
            className={`${fieldClass} ${state.errors.facebook ? "border-accent" : "border-line"}`}
          />
        </Field>
      </Section>

      <Section title={t("language")}>
        <div role="group" aria-label={t("language")} className="flex flex-wrap gap-2">
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={v.language === l}
              onClick={() => set("language")(v.language === l ? "" : l)}
              className={chip(v.language === l)}
            >
              {tLang(l)}
            </button>
          ))}
        </div>
      </Section>

      {isNew && (
        <Section title={t("inquiry")} hint={t("inquiryHint")}>
          <div role="group" aria-label={t("source")} className="flex flex-wrap gap-2">
            {MANUAL_SOURCES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={source === s}
                onClick={() => setSource(source === s ? "" : s)}
                className={chip(source === s)}
              >
                {tInquiry(`source.${s}`)}
              </button>
            ))}
          </div>
          {source && (
            <>
              <Field label={t("service")}>
                <select
                  name="serviceId"
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  className={`${fieldClass} border-line appearance-none`}
                >
                  <option value="">{t("serviceUnknown")}</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("message")}>
                <textarea
                  name="message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={2}
                  maxLength={4000}
                  className="w-full rounded-xl border border-line bg-white px-4 py-3 text-base outline-none focus:border-accent"
                />
              </Field>
            </>
          )}
        </Section>
      )}

      {showNote ? (
        <Section title={t("note")} hint={t("noteHint")}>
          <textarea
            name="note"
            value={v.note}
            onChange={(e) => set("note")(e.target.value)}
            rows={3}
            maxLength={4000}
            aria-label={t("note")}
            className="w-full rounded-xl border border-line bg-white px-4 py-3 text-base outline-none focus:border-accent"
          />
        </Section>
      ) : (
        <button type="button" onClick={() => setShowNote(true)} className="self-start py-2 text-sm font-bold text-accent">
          + {t("addNote")}
        </button>
      )}

      {showDuplicates && (
        <div role="alert" className="flex flex-col gap-3 rounded-2xl bg-accent-soft p-4">
          <span className="text-[15px] font-bold text-accent">{t("duplicateTitle")}</span>
          <span className="text-sm text-ink">{t("duplicateText")}</span>
          <ul className="flex flex-col gap-2">
            {state.duplicates.map((d) => (
              <li key={`${d.clientId}-${d.channelType}`}>
                <Link
                  href={`/clients/${d.clientId}`}
                  className="flex h-11 items-center justify-between rounded-xl bg-white px-4 text-sm font-bold"
                >
                  {t("duplicateOpen", { type: t(`duplicateType.${d.channelType}`) })}
                  <span aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
          <button
            type="submit"
            disabled={pending}
            onClick={() => {
              if (confirmRef.current) confirmRef.current.value = "1";
            }}
            className="h-11 rounded-xl border border-accent text-sm font-bold text-accent disabled:opacity-60"
          >
            {t("duplicateSaveAnyway")}
          </button>
        </div>
      )}

      {state.formError && (
        <p role="alert" className="rounded-xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent">
          {t("errors.save_failed")}
        </p>
      )}

      {!showDuplicates && (
        <button
          type="submit"
          disabled={pending}
          onClick={() => {
            if (confirmRef.current) confirmRef.current.value = "0";
          }}
          className="h-12 rounded-xl bg-ink text-base font-bold text-white disabled:opacity-60"
        >
          {pending ? t("saving") : t("save")}
        </button>
      )}
    </form>
  );
}

function Section({ title, hint, children }: { title?: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3">
      {title && (
        <legend className="mb-3 flex flex-col gap-0.5">
          <span className="text-xs font-bold uppercase tracking-[0.05em] text-muted">{title}</span>
          {hint && <span className="text-[13px] text-muted">{hint}</span>}
        </legend>
      )}
      {children}
    </fieldset>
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
        <span className="text-[13px] font-semibold text-accent">{error}</span>
      ) : (
        hint && <span className="text-[13px] text-muted">{hint}</span>
      )}
    </label>
  );
}
