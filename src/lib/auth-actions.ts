"use server";

import { hasLocale } from "next-intl";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/next-path";

// Server Actions входу й виходу. Виконуються на сервері; пароль не потрапляє в логи.

export type LoginState = {
  error: "invalid" | "rate_limit" | "unknown" | null;
};

function pickLocale(value: FormDataEntryValue | null) {
  const raw = typeof value === "string" ? value : "";
  return hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
}

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const locale = pickLocale(formData.get("locale"));

  if (!email || !password) {
    return { error: "invalid" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    if (error.status === 429) return { error: "rate_limit" };
    if (error.code === "invalid_credentials") return { error: "invalid" };
    console.error("signIn failed", error.status, error.code); // без email і пароля
    return { error: "unknown" };
  }

  // Успіх: cookies сесії вже записані клієнтом Supabase → туди, куди йшла (?next=), або на головну.
  // next перевіряється: лише внутрішній шлях застосунку (захист від переадресації на чужий сайт).
  return redirect({ href: safeNextPath(formData.get("next")) ?? "/", locale });
}

export async function signOut(formData: FormData) {
  const locale = pickLocale(formData.get("locale"));
  const supabase = await createClient();
  await supabase.auth.signOut();
  return redirect({ href: "/login", locale });
}
