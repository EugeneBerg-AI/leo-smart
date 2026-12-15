import "server-only";

// Cloudflare Turnstile — перевірка «не робот» для публічної форми (розд. 5.2 v1.2, R1.5b).
// Документація (звірено 15.12.2026): developers.cloudflare.com/turnstile/get-started/server-side-validation/
//
// Змінні оточення (значення — лише в .env.local / /opt/leo-smart/.env, вписує Євген):
//   TURNSTILE_SITE_KEY   — публічний ключ віджета. БЕЗ префікса NEXT_PUBLIC_: читається на сервері
//                          під час запиту й передається у форму, тож образ не треба перезбирати.
//   TURNSTILE_SECRET_KEY — секрет, лише сервер.
//
// Без ключів: у розробці (next dev) перевірку пропускаємо з попередженням у лозі;
// у production форма відмовляє («не налаштовано» — краще, ніж відкрита для ботів).
//
// Тестові ключі Cloudflare (працюють на будь-якому домені, у т. ч. localhost):
//   site 1x00000000000000000000AA + secret 1x0000000000000000000000000000000AA — завжди «пройдено»;
//   secret 2x0000000000000000000000000000000AA — завжди «не пройдено».

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const TURNSTILE_ACTION = "inquiry";

// Домени, на яких може бути розв'язаний віджет. Тестовий secret завжди повертає «example.com».
const ALLOWED_HOSTNAMES = new Set(["leoluxe.pl", "localhost", "site.localhost"]);
const TEST_SECRET_PREFIX = "1x0000000000000000000000000000000";

export type TurnstileResult = "ok" | "failed" | "unavailable";

type VerifyResponse = {
  success: boolean;
  hostname?: string;
  action?: string;
  "error-codes"?: string[];
};

export function turnstileSiteKey(): string | null {
  return process.env.TURNSTILE_SITE_KEY || null;
}

let warnedDev = false;

export async function verifyTurnstile(token: string, ip: string): Promise<TurnstileResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  if (!secret) {
    if (process.env.NODE_ENV !== "production") {
      if (!warnedDev) {
        console.warn("Turnstile: TURNSTILE_SECRET_KEY не задано — перевірку пропущено (лише розробка)");
        warnedDev = true;
      }
      return "ok";
    }
    console.error("Turnstile: TURNSTILE_SECRET_KEY не задано в production");
    return "unavailable";
  }

  if (!token || token.length > 2048) return "failed";

  const body = new URLSearchParams({ secret, response: token });
  if (ip && ip !== "local") body.set("remoteip", ip);

  let data: VerifyResponse;
  try {
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(10_000), // як у прикладах Cloudflare
      cache: "no-store",
    });
    data = (await res.json()) as VerifyResponse;
  } catch (e) {
    // Мережа / таймаут: заявку не приймаємо, клієнтка побачить «спробуйте ще раз»
    console.error("Turnstile: siteverify недоступний", e instanceof Error ? e.name : "unknown");
    return "unavailable";
  }

  if (!data.success) {
    // Коди помилок без персональних даних (напр. timeout-or-duplicate, invalid-input-response)
    console.warn("Turnstile: не пройдено", (data["error-codes"] ?? []).join(","));
    return "failed";
  }

  const isTestSecret = secret.startsWith(TEST_SECRET_PREFIX);
  if (!isTestSecret) {
    if (!data.hostname || !ALLOWED_HOSTNAMES.has(data.hostname)) {
      console.warn("Turnstile: чужий hostname", data.hostname ?? "-");
      return "failed";
    }
    if (data.action !== TURNSTILE_ACTION) {
      console.warn("Turnstile: інший action", data.action ?? "-");
      return "failed";
    }
  }

  return "ok";
}
