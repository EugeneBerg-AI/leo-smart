import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import type { Database } from "./database.types";

// Оновлення сесії Supabase у proxy (src/proxy.ts).
//
// Що відбувається:
// 1. getClaims() перевіряє підпис JWT із cookie; якщо токен доступу прострочений —
//    обмінює refresh token на новий (Supabase записує нові cookies через setAll).
// 2. Нові cookies записуються в ЗАПИТ (щоб сторінки цього ж запиту вже бачили
//    свіжий токен) і запам'ятовуються, щоб потім покласти їх у ВІДПОВІДЬ браузеру.
//
// Повертає claims (дані з токена; null = не увійшов) і функцію, що додає
// cookies та заголовки «не кешувати» до будь-якої відповіді (next-intl, redirect).

type PendingCookie = Parameters<NextResponse["cookies"]["set"]>;

export async function refreshSession(request: NextRequest) {
  const pendingCookies: PendingCookie[] = [];
  const pendingHeaders: Record<string, string> = {};

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase env vars are missing");
  }

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          pendingCookies.push([name, value, options]);
        });
        Object.assign(pendingHeaders, headers);
      },
    },
  });

  // Між створенням клієнта і getClaims() нічого не вставляти (рекомендація Supabase).
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims ?? null;

  function applyTo<T extends NextResponse>(response: T): T {
    pendingCookies.forEach((args) => response.cookies.set(...args));
    Object.entries(pendingHeaders).forEach(([name, value]) =>
      response.headers.set(name, value),
    );
    return response;
  }

  return { claims, applyTo };
}
