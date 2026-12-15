// Дати календаря — рядки «YYYY-MM-DD» за Варшавою (без часового поясу).
// Часові пояси рахує база (calendar_appointments повертає місцеві дату й час),
// тут — лише арифметика днів. Об'єкт Date беремо на 12:00 UTC: від такого моменту
// ±1 доба ніколи не перескакує дату, хоч би де стояв сервер.

export const TIME_ZONE = "Europe/Warsaw";

// Робочий день Ірини (пн–сб 10:00–21:00) — сітка дня за замовчуванням.
// База години не примушує: запис поза ними розширить сітку.
export const DAY_START_HOUR = 10;
export const DAY_END_HOUR = 21;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function toDate(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// Справжня дата календаря («2026-02-30» — ні)
export function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && ISO_DATE.test(value) && toIso(toDate(value)) === value;
}

// Сьогодні за Варшавою (en-CA форматує саме як YYYY-MM-DD)
export function todayInWarsaw(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

// Хвилини від початку доби за Варшавою (для лінії «зараз»)
export function minutesNowInWarsaw(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

export function addDays(iso: string, days: number): string {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

// 0 = понеділок … 6 = неділя
export function weekdayIndex(iso: string): number {
  return (toDate(iso).getUTCDay() + 6) % 7;
}

export function mondayOf(iso: string): string {
  return addDays(iso, -weekdayIndex(iso));
}

// Date для форматування підписів (next-intl форматує в Europe/Warsaw — дата та сама)
export function dateForLabel(iso: string): Date {
  return toDate(iso);
}

// «10:30:00» → хвилини від початку доби
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

// «10:30:00» → «10:30»
export function shortTime(time: string): string {
  return time.slice(0, 5);
}

// «Марта Вишневська» → «Марта В.» (як у макеті календаря)
export function shortName(firstName: string, lastName: string | null): string {
  const initial = lastName?.trim().charAt(0);
  return initial ? `${firstName} ${initial.toUpperCase()}.` : firstName;
}

export function serviceName(
  locale: string,
  row: { service_pl: string; service_uk: string; service_ru: string },
): string {
  return locale === "uk" ? row.service_uk : locale === "ru" ? row.service_ru : row.service_pl;
}

// Чи вже почався запис (кнопки «Завершено» / «Не прийшла»; база перевіряє те саме)
export function hasStarted(startsAt: string, now: Date = new Date()): boolean {
  return new Date(startsAt).getTime() <= now.getTime();
}
