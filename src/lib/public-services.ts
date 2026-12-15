import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

// Активні послуги для ПУБЛІЧНОЇ форми заявки (leoluxe.pl/<мова>/zapis).
//
// Відвідувачка сайту не увійшла, тому звичайний клієнт (RLS) таблицю services не покаже.
// Читаємо на сервері через secret key, але віддаємо в браузер лише id і назву активних послуг.
//
// Кеш у пам'яті на 10 хв: список змінюється рідко (seed послуг), а форму можуть відкривати часто.
// Ціну тут НЕ віддаємо: на формі її не показуємо (рішення про ціни на сайті — разом із лендингом R3).

type Row = { id: string; name_pl: string; name_uk: string; name_ru: string };

const TTL_MS = 10 * 60_000;
let cache: { at: number; rows: Row[] } | null = null;

async function loadRows(): Promise<Row[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rows;

  const { data, error } = await createAdminClient()
    .from("services")
    .select("id, name_pl, name_uk, name_ru")
    .eq("active", true)
    .order("sort_order");

  if (error) {
    console.error("public services lookup failed", error.code);
    // Краще показати форму без списку (поле «послуга» необов'язкове), ніж зламати сторінку
    return cache?.rows ?? [];
  }

  cache = { at: Date.now(), rows: data };
  return cache.rows;
}

export async function getPublicServices(locale: string): Promise<{ id: string; name: string }[]> {
  const rows = await loadRows();
  return rows.map((s) => ({
    id: s.id,
    name: locale === "uk" ? s.name_uk : locale === "ru" ? s.name_ru : s.name_pl,
  }));
}
