"use client";

import { useActionState, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { signIn, type LoginState } from "@/lib/auth-actions";

// Форма входу. autoComplete="username" / "current-password" — щоб iPhone
// запропонував збережений пароль зі «Зв'язки ключів» (Face ID).

const initialState: LoginState = { error: null };

export function LoginForm() {
  const t = useTranslations("Login");
  const locale = useLocale();
  // ?next=… (куди повернути після входу) читаємо з адреси в момент відправки:
  // так сторінка входу лишається статичною (без useSearchParams і Suspense)
  const [state, formAction, pending] = useActionState(
    (prev: LoginState, formData: FormData) => {
      const next = new URLSearchParams(window.location.search).get("next");
      if (next) formData.set("next", next);
      return signIn(prev, formData);
    },
    initialState,
  );
  // Email тримаємо в стані сторінки: після помилки поле не очищається,
  // а сервер не повертає email (не потрапляє в логи).
  const [email, setEmail] = useState("");

  const fieldClass =
    "h-12 w-full rounded-xl border border-line bg-white px-4 text-base outline-none focus:border-accent";

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="locale" value={locale} />

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-muted">{t("email")}</span>
        <input
          name="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          className={fieldClass}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-muted">{t("password")}</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={fieldClass}
        />
      </label>

      {state.error && (
        <p role="alert" className="rounded-xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent">
          {t(`errors.${state.error}`)}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-2 h-12 rounded-xl bg-ink text-base font-bold text-white disabled:opacity-60"
      >
        {pending ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}
