import "server-only";

import { createClient } from "@/lib/supabase/server";

// Активні послуги для вибору (назва мовою інтерфейсу, порядок — sort_order).
export async function getServiceOptions(locale: string): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("services")
    .select("id, name_pl, name_uk, name_ru")
    .eq("active", true)
    .order("sort_order");

  if (error) {
    console.error("getServiceOptions failed", error.code);
    throw new Error("Services lookup failed");
  }

  return data.map((s) => ({
    id: s.id,
    name: locale === "uk" ? s.name_uk : locale === "ru" ? s.name_ru : s.name_pl,
  }));
}
