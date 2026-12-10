import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Серверний клієнт Supabase із SECRET key.
// Обходить RLS — тому лише для серверного коду (Route Handlers, Server Actions, cron).
// `import "server-only"` зупинить збірку, якщо цей файл випадково імпортують у клієнтський компонент.
//
// Клієнти з користувацькою сесією (вхід Ірини й Євгена, @supabase/ssr) — у R1.

export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super("Supabase env vars are missing (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY)");
    this.name = "SupabaseNotConfiguredError";
  }
}

export function createAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new SupabaseNotConfiguredError();
  }

  return createClient(url, secretKey, {
    auth: {
      // Серверний клієнт не входить як користувач: жодних сесій, cookies чи оновлення токенів
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
