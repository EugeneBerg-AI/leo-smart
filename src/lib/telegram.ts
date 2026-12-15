import "server-only";

// Надсилання повідомлення в Telegram (Bot API sendMessage) — без бібліотек, звичайний fetch.
//
// Змінні оточення (значення — лише .env.local / /opt/leo-smart/.env, вписує Євген; ті самі, що в бекапі):
//   TELEGRAM_BOT_TOKEN — токен бота Leo Smart
//   TELEGRAM_CHAT_ID   — кому писати; кілька через кому (Євген, пізніше Ірина)
//
// Надійність (розд. 7.6 v1.3.1 «повторні спроби»): до 3 спроб на кожен чат, таймаут 8 с;
// 429 — чекаємо retry_after (≤ 10 с), 5xx / мережа — 1 с, 3 с; 4xx (окрім 429) не повторюємо.
// У лог — лише коди помилок: токен входить в URL, тож URL і тіло запиту НЕ логуються.

const API = "https://api.telegram.org";
const MAX_ATTEMPTS = 3;

export type TelegramButton = { text: string; url: string };

type ApiResponse = {
  ok: boolean;
  error_code?: number;
  description?: string;
  parameters?: { retry_after?: number };
};

/** Екранування для parse_mode HTML: <, > і & поза тегами (вимога Bot API). */
export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function chatIds(): string[] {
  return (process.env.TELEGRAM_CHAT_ID ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function telegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN) && chatIds().length > 0;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sendOne(token: string, chatId: string, html: string, button?: TelegramButton): Promise<boolean> {
  const body = JSON.stringify({
    chat_id: chatId,
    text: html.slice(0, 4096), // ліміт Bot API
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(button ? { reply_markup: { inline_keyboard: [[button]] } } : {}),
  });

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let wait = attempt === 1 ? 1000 : 3000;
    try {
      const res = await fetch(`${API}/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      });
      const data = (await res.json()) as ApiResponse;
      if (data.ok) return true;

      const code = data.error_code ?? res.status;
      console.error("telegram sendMessage failed", code, attempt);
      if (code === 429) {
        wait = Math.min((data.parameters?.retry_after ?? 1) * 1000, 10_000);
      } else if (code < 500) {
        return false; // неправильний токен / chat_id / текст — повтор не допоможе
      }
    } catch (e) {
      console.error("telegram sendMessage error", e instanceof Error ? e.name : "unknown", attempt);
    }
    if (attempt < MAX_ATTEMPTS) await sleep(wait);
  }
  return false;
}

/** Надсилає HTML-повідомлення всім чатам із TELEGRAM_CHAT_ID. true — хоча б один отримав. */
export async function sendTelegram(html: string, button?: TelegramButton): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const ids = chatIds();
  if (!token || ids.length === 0) {
    console.warn("telegram: TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID не задано — сповіщення пропущено");
    return false;
  }
  const results = await Promise.all(ids.map((id) => sendOne(token, id, html, button)));
  return results.some(Boolean);
}
