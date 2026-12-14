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

export const getStaff = cache(async (): Promise<Staff> => {
  // Лише під час запиту: сесія залежить від cookies і поточного часу (термін дії токена)
  await connection();
  const locale = await getLocale();
  const supabase = await createClient();

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims.sub;
  if (!userId) {
    return redirect({ href: "/login", locale });
  }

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
  if (!profile) {
    return redirect({ href: "/no-access", locale });
  }

  return { id: profile.id, displayName: profile.display_name, role: profile.role };
});
