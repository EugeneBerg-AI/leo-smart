import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { hasLocale } from "next-intl";
import { routing } from "./i18n/routing";
import { refreshSession } from "./lib/supabase/proxy";

// Proxy (у Next 16 так називається колишній middleware). Виконується перед кожною сторінкою:
// 1. Оновлює сесію Supabase (cookies).
// 2. Без входу пускає лише на сторінку входу; решту перенаправляє на /<мова>/login.
// 3. Якщо вже увійшла й відкриває /login — перенаправляє на головну.
// 4. Мова: адресу без мови next-intl перенаправляє на мовну версію (/ → /pl).
//
// Це перший рубіж. Другий — перевірка в макеті застосунку (src/lib/auth.ts),
// третій — RLS у базі (без рядка в profiles дані не видно взагалі).

const intlMiddleware = createMiddleware(routing);

// Сторінки, доступні без входу (шлях після мови)
const PUBLIC_PATHS = ["/login", "/zapis", "/privacy"]; // форма й політика — до розділення доменів (крок 2)

export default async function proxy(request: NextRequest) {
  const { claims, applyTo } = await refreshSession(request);

  const [, firstSegment, ...rest] = request.nextUrl.pathname.split("/");

  // Адреса без мови (/ або /login) — спершу хай next-intl додасть мову; перевірка — на наступному запиті
  if (!hasLocale(routing.locales, firstSegment)) {
    return applyTo(intlMiddleware(request));
  }

  const locale = firstSegment;
  const path = "/" + rest.join("/");
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + "/"));

  if (!claims && !isPublic) {
    return applyTo(NextResponse.redirect(new URL(`/${locale}/login`, request.url)));
  }

  if (claims && path === "/login") {
    return applyTo(NextResponse.redirect(new URL(`/${locale}`, request.url)));
  }

  return applyTo(intlMiddleware(request));
}

export const config = {
  // Усі адреси, крім /api, /_next, /_vercel і файлів із крапкою (favicon.ico, manifest, іконки)
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
