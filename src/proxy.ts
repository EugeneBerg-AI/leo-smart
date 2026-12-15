import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { hasLocale } from "next-intl";
import { routing } from "./i18n/routing";
import { refreshSession } from "./lib/supabase/proxy";
import { crossHostUrl, hostRole, isSitePath, requestHost } from "./lib/site-hosts";
import { safeNextPath } from "./lib/next-path";

// Proxy (у Next 16 так називається колишній middleware). Виконується перед кожною сторінкою.
//
// Спершу — ДОМЕН (src/lib/site-hosts.ts):
//   leoluxe.pl (сайт): лише форма й політика; корінь → форма; будь-яка сторінка застосунку
//     (/login, /calendar…) → та сама адреса на app.leoluxe.pl. Сесію Supabase тут НЕ чіпаємо:
//     публічний сайт не ставить і не читає cookies входу (вони й так прив'язані до app.leoluxe.pl).
//   app.leoluxe.pl (застосунок): форма й політика → та сама адреса на leoluxe.pl; решта — як раніше:
//     1. Оновлює сесію Supabase (cookies).
//     2. Без входу пускає лише на сторінку входу; решту перенаправляє на /<мова>/login.
//     3. Якщо вже увійшла й відкриває /login — перенаправляє на головну.
//   localhost (розробка): застосунок + сторінки сайту без входу.
// Мова: адресу без мови next-intl перенаправляє на мовну версію (/ → /pl).
//
// Це перший рубіж. Другий — перевірка в макеті застосунку (src/lib/auth.ts),
// третій — RLS у базі (без рядка в profiles дані не видно взагалі).

const intlMiddleware = createMiddleware(routing);

// Сторінки застосунку, доступні без входу (шлях після мови)
const PUBLIC_APP_PATHS = ["/login"];

function splitPath(pathname: string): { locale: string | null; path: string } {
  const [, first, ...rest] = pathname.split("/");
  return hasLocale(routing.locales, first)
    ? { locale: first, path: "/" + rest.join("/") }
    : { locale: null, path: pathname };
}

function redirect(url: URL): NextResponse {
  return NextResponse.redirect(url, 307);
}

function siteProxy(request: NextRequest, host: string): NextResponse {
  const { locale, path } = splitPath(request.nextUrl.pathname);

  // Без мови (/ або /zapis) — next-intl додасть мову; перевірка — на наступному запиті
  if (!locale) return intlMiddleware(request);

  // /pl → /pl/zapis (окремого лендингу до R3 немає)
  if (path === "/") return redirect(new URL(`/${locale}/zapis`, request.url));

  if (!isSitePath(path)) {
    const target = crossHostUrl(request.nextUrl, host, "app");
    return target ? redirect(target) : NextResponse.rewrite(new URL("/404", request.url));
  }

  return intlMiddleware(request);
}

async function appProxy(request: NextRequest, host: string, allowSitePaths: boolean): Promise<NextResponse> {
  const { locale, path } = splitPath(request.nextUrl.pathname);

  // Сторінки сайту на домені застосунку → leoluxe.pl (до оновлення сесії: на сайті вона не потрібна)
  if (locale && isSitePath(path) && !allowSitePaths) {
    const target = crossHostUrl(request.nextUrl, host, "site");
    if (target) return redirect(target);
  }

  const { claims, applyTo } = await refreshSession(request);

  // Адреса без мови (/ або /login) — спершу хай next-intl додасть мову; перевірка — на наступному запиті
  if (!locale) return applyTo(intlMiddleware(request));

  const isPublic =
    PUBLIC_APP_PATHS.some((p) => path === p || path.startsWith(p + "/")) ||
    (allowSitePaths && isSitePath(path));

  if (!claims && !isPublic) {
    // Запам'ятати, куди йшла (?next=/clients/…), — після входу повернемо туди (src/lib/next-path.ts)
    const login = new URL(`/${locale}/login`, request.url);
    const next = safeNextPath(path + request.nextUrl.search);
    if (next) login.searchParams.set("next", next);
    return applyTo(NextResponse.redirect(login));
  }

  if (claims && path === "/login") {
    // Уже увійшла (напр. друга вкладка) — одразу туди, куди йшла
    const next = safeNextPath(request.nextUrl.searchParams.get("next"));
    return applyTo(NextResponse.redirect(new URL(`/${locale}${next ?? ""}`, request.url)));
  }

  return applyTo(intlMiddleware(request));
}

export default async function proxy(request: NextRequest) {
  const host = requestHost(request.headers.get("host"));
  switch (hostRole(host)) {
    case "site":
      return siteProxy(request, host);
    case "dev-app":
      return appProxy(request, host, true);
    default:
      return appProxy(request, host, false);
  }
}

export const config = {
  // Усі адреси, крім /api, /_next, /_vercel і файлів із крапкою (favicon.ico, manifest, іконки)
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
