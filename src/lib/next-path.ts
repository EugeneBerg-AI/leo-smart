// Повернення після входу: куди йшла людина, коли її відправили на /login (?next=…).
//
// Приклад: кнопка «Відкрити картку клієнтки» в Telegram → /clients/<id> → немає входу →
// /uk/login?next=/clients/<id> → після входу — знову картка клієнтки, а не «Сьогодні».
//
// Безпека (захист від «відкритої переадресації» на чужий сайт): приймаємо лише внутрішній шлях
// застосунку — починається з одного «/», без «//», «\», пробілів і схем (https:, javascript:).
// Шлях — БЕЗ мови (/clients/…); мову додає next-intl.

const MAX_LENGTH = 500;
const SAFE_PATH = /^\/(?![/\\])[^\s\\]*$/;

/** Безпечний шлях для повернення або null (тоді — на головну). */
export function safeNextPath(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_LENGTH) return null;
  if (!SAFE_PATH.test(raw)) return null;
  if (raw === "/" || raw === "/login" || raw.startsWith("/login?") || raw.startsWith("/login/")) return null;
  return raw;
}
