// Розділення доменів (R1.5b): один застосунок Next.js обслуговує два домени, Caddy передає обидва
// в той самий контейнер (Caddyfile не змінюємо). Роль визначаємо за заголовком Host.
//
//   leoluxe.pl      — публічний сайт: лише форма заявки (/zapis) і політика (/privacy)
//   app.leoluxe.pl  — застосунок Ірини (вхід, CRM)
//
// Локально (next dev; Chrome і Safari відкривають *.localhost без налаштувань):
//   localhost       — застосунок + сторінки сайту, без переадресацій (для зручності розробки, як було)
//   site.localhost  — поводиться як leoluxe.pl
//   app.localhost   — поводиться як app.leoluxe.pl
//   (пара не site.localhost ↔ localhost: Next вважає localhost:3000 «своєю» адресою і робить
//    переадресацію туди відносною — браузер лишився б на site.localhost і зациклився)
//
// Невідомий хост (IP-адреса, healthcheck контейнера) — як застосунок, без переадресацій між доменами.

export type HostRole = "site" | "app" | "dev-app";

type HostPair = { site: string; app: string };

const PROD: HostPair = { site: "leoluxe.pl", app: "app.leoluxe.pl" };
const DEV: HostPair = { site: "site.localhost", app: "app.localhost" };
const DEV_ALL = "localhost";

// Шляхи (після мови), які належать сайту
export const SITE_PATHS = ["/zapis", "/privacy"] as const;

export function isSitePath(path: string): boolean {
  return SITE_PATHS.some((p) => path === p || path.startsWith(p + "/"));
}

/**
 * Хост із заголовка Host без порту, у нижньому регістрі («site.localhost:3000» → «site.localhost»).
 * Саме заголовок, а не request.nextUrl: у Next nextUrl.hostname — адреса, на якій слухає сервер
 * (у контейнері — localhost), а Caddy передає оригінальний Host відвідувача.
 */
export function requestHost(hostHeader: string | null): string {
  return (hostHeader ?? "").toLowerCase().replace(/:\d+$/, "");
}

export function hostRole(hostname: string): HostRole {
  if (hostname === PROD.site || hostname === DEV.site) return "site";
  if (hostname === DEV_ALL) return "dev-app";
  return "app";
}

/**
 * Адреса на «іншому» домені з тим самим шляхом і параметрами (host — з requestHost).
 * null — для цього хоста пари немає (невідомий хост): переадресацію не робимо.
 */
export function crossHostUrl(current: URL, host: string, target: "site" | "app"): URL | null {
  const pair = host === PROD.site || host === PROD.app ? PROD : host === DEV.site || host === DEV.app ? DEV : null;
  if (!pair) return null;

  const url = new URL(current); // шлях і параметри (?d=…) — ті самі
  url.hostname = pair[target];
  if (pair === PROD) {
    // За Caddy запит до контейнера йде по http на :3000 — назовні завжди https без порту
    url.protocol = "https:";
    url.port = "";
  }
  return url;
}
