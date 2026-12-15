import "server-only";

// Простий rate limit у пам'яті процесу (розд. 7.6 v1.3.1: «rate limiting публічних endpoint»).
//
// Чому без Redis: застосунок працює одним контейнером на VPS — один процес, одна пам'ять.
// Після перезапуску контейнера лічильники обнуляються — для захисту форми від спаму це прийнятно.
// Ключ (напр. IP) живе лише тут, у пам'яті, і нікуди не записується (ні в базу, ні в лог).
//
// Алгоритм — «ковзне вікно»: для кожного ключа зберігаємо моменти останніх спроб
// і рахуємо, скільки з них у межах вікна.

type Rule = { limit: number; windowMs: number };

const buckets = new Map<string, number[]>();
let lastSweep = Date.now();

// Раз на 10 хв прибираємо ключі без свіжих спроб, щоб Map не росла безкінечно
function sweep(now: number, maxWindowMs: number) {
  if (now - lastSweep < 10 * 60_000) return;
  lastSweep = now;
  for (const [key, times] of buckets) {
    if (times.every((t) => now - t > maxWindowMs)) buckets.delete(key);
  }
}

/**
 * Реєструє спробу й повертає true, якщо вона в межах ліміту.
 * Спроба понад ліміт теж НЕ записується (щоб бот, який довбе форму, не продовжував собі блокування безкінечно
 * і людина могла спробувати знову, щойно вікно минуло).
 */
export function hit(key: string, rule: Rule): boolean {
  const now = Date.now();
  sweep(now, Math.max(rule.windowMs, 60 * 60_000));

  const recent = (buckets.get(key) ?? []).filter((t) => now - t < rule.windowMs);
  if (recent.length >= rule.limit) {
    buckets.set(key, recent);
    return false;
  }
  recent.push(now);
  buckets.set(key, recent);
  return true;
}
