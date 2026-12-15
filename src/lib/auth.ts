import "server-only";

import { cache } from "react";
import { connection } from "next/server";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

// Хто зараз працює в застосунку (Ірина — owner, Євген — admin).
// Другий рубіж після proxy: перевіряє підпис токена (getClaims) і наявність рядка в profiles.
// Без входу → /login; увійшов, але без профілю → /no-access (RLS однаково не покаже даних).
// cache() — у межах одного запиту перевірка виконується один раз, скільки б компонентів її не викликало.

export type Staff = {
  id: string;
  displayName: string;
  role: Database["public"]["Enums"]["app_role"];
};

// Спільна частина: хто увійшов. "anonymous" — немає сесії, null — немає профілю.
// Не читає мову і не перенаправляє — тому придатна і для Server Actions
// (у Server Action Next 16 не можна викликати getLocale() / next/root-params).
async function loadStaff(): Promise<Staff | null | "anonymous"> {
  const supabase = await createClient();

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims.sub;
  if (!userId) return "anonymous";

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, display_name, role")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    // У лог — лише код помилки, без даних користувача
    console.error("getStaff: profiles query failed", error.code);
    throw new Error("Profile lookup failed");
  }
  if (!profile) return null;

  return { id: profile.id, displayName: profile.display_name, role: profile.role };
}

export const getStaff = cache(async (): Promise<Staff> => {
  // Лише під час запиту: сесія залежить від cookies і поточного часу (термін дії токена)
  await connection();
  const staff = await loadStaff();
  if (staff === "anonymous") {
    return redirect({ href: "/login", locale: await getLocale() });
  }
  if (!staff) {
    return redirect({ href: "/no-access", locale: await getLocale() });
  }
  return staff;
});

// Для Server Actions: співробітник або null (без перенаправлення — дію просто відхиляємо).
// RLS однаково не дасть нічого записати без профілю; це — зрозуміла відмова раніше.
export async function getStaffForAction(): Promise<Staff | null> {
  const staff = await loadStaff();
  return staff === "anonymous" ? null : staff;
}
