import { parsePhoneNumberFromString } from "libphonenumber-js";

// Нормалізація контактів клієнтки перед записом у client_channels (розд. 3.3 v1.3.1):
//   value_normalized — для пошуку й перевірки дубліката (телефон E.164, посилання без параметрів);
//   value_display    — як показувати Ірині.
// Без «server-only»: чисті функції, але імпортувати їх варто лише на сервері
// (libphonenumber-js додає ~80 KB, у браузер його не тягнемо).

export type ManualChannelType = "phone" | "instagram_profile_url" | "facebook_profile_url";

export type NormalizedChannel = {
  channel_type: ManualChannelType;
  value_normalized: string;
  value_display: string;
};

type Result = { ok: true; channel: NormalizedChannel } | { ok: false };

const FAIL: Result = { ok: false };

// ---------------------------------------------------------------------------
// Телефон → E.164. Країна за замовчуванням — Польща: «600 123 456» → +48600123456.
// «0048…» / «+380…» / «00380…» розпізнаються як міжнародні.
// ---------------------------------------------------------------------------
export function normalizePhone(input: string): Result {
  const raw = input.trim();
  if (!raw) return FAIL;

  const phone = parsePhoneNumberFromString(raw, "PL");
  if (!phone || !phone.isValid()) return FAIL;

  return {
    ok: true,
    channel: {
      channel_type: "phone",
      value_normalized: phone.number, // E.164, напр. +48600123456
      value_display: phone.formatInternational(), // +48 600 123 456
    },
  };
}

// Телефон для показу Ірині: «+48 600 123 456». Форма сайту (submit_inquiry) зберігає
// value_display = E.164 без пробілів, тому форматуємо під час показу; не вдалося — як збережено.
export function displayPhone(normalized: string, stored: string): string {
  const parsed = normalizePhone(normalized);
  return parsed.ok ? parsed.channel.value_display : stored;
}

// Розбір посилання: додає https://, якщо його немає. null — не URL.
function toUrl(raw: string): URL | null {
  try {
    return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
}

function pathSegments(url: URL): string[] {
  return url.pathname.split("/").filter(Boolean).map((s) => decodeURIComponent(s));
}

// ---------------------------------------------------------------------------
// Instagram: «@anna.test», «anna.test», «instagram.com/anna.test/?igsh=…»
//   → https://www.instagram.com/anna.test  (показ: @anna.test)
// ---------------------------------------------------------------------------
const IG_USERNAME = /^[a-z0-9._]{1,30}$/;
// Розділи Instagram, які не є профілем (посилання на допис, рілс тощо)
const IG_RESERVED = new Set(["p", "reel", "reels", "tv", "explore", "accounts", "direct", "stories"]);

export function normalizeInstagram(input: string): Result {
  const raw = input.trim();
  if (!raw) return FAIL;

  let username: string | undefined;

  if (/instagram\.com|instagr\.am/i.test(raw)) {
    const url = toUrl(raw);
    if (!url) return FAIL;
    const segments = pathSegments(url);
    // instagram.com/stories/<username>/… — історія конкретного профілю
    username = segments[0]?.toLowerCase() === "stories" ? segments[1] : segments[0];
    if (username && IG_RESERVED.has(username.toLowerCase())) return FAIL;
  } else {
    username = raw.replace(/^@/, "");
  }

  username = username?.toLowerCase();
  if (!username || !IG_USERNAME.test(username)) return FAIL;

  return {
    ok: true,
    channel: {
      channel_type: "instagram_profile_url",
      value_normalized: `https://www.instagram.com/${username}`,
      value_display: `@${username}`,
    },
  };
}

// ---------------------------------------------------------------------------
// Facebook / Messenger:
//   facebook.com/anna.test?ref=… · m.facebook.com/anna.test · fb.com/anna.test
//     → https://www.facebook.com/anna.test
//   facebook.com/profile.php?id=100… · facebook.com/people/Імʼя/100… · m.me/100… · messages/t/100…
//     → https://www.facebook.com/profile.php?id=100…
//   «anna.test» без адреси — вважаємо іменем профілю.
// ---------------------------------------------------------------------------
const FB_USERNAME = /^[a-z0-9.]{5,50}$/;
const FB_ID = /^[0-9]{5,25}$/;
const FB_HOSTS = /(^|\.)(facebook\.com|fb\.com|fb\.me|m\.me|messenger\.com)$/i;
// Розділи Facebook, які не є профілем (групи, дописи, «поділитися» тощо)
const FB_RESERVED = new Set([
  "groups", "share", "watch", "events", "pages", "marketplace", "reel", "posts", "login",
  "photo.php", "permalink.php", "story.php", "home.php",
]);

function fbResult(kind: "id" | "username", value: string): Result {
  const normalized =
    kind === "id"
      ? `https://www.facebook.com/profile.php?id=${value}`
      : `https://www.facebook.com/${value}`;
  return {
    ok: true,
    channel: {
      channel_type: "facebook_profile_url",
      value_normalized: normalized,
      value_display: normalized.replace("https://www.", ""),
    },
  };
}

export function normalizeFacebook(input: string): Result {
  const raw = input.trim();
  if (!raw) return FAIL;

  const looksLikeUrl = /[/]|\.com|\.me/i.test(raw);
  if (!looksLikeUrl) {
    const value = raw.replace(/^@/, "").toLowerCase();
    if (FB_ID.test(value)) return fbResult("id", value);
    return FB_USERNAME.test(value) ? fbResult("username", value) : FAIL;
  }

  const url = toUrl(raw);
  if (!url || !FB_HOSTS.test(url.hostname)) return FAIL;

  const segments = pathSegments(url);
  const first = segments[0]?.toLowerCase();

  // profile.php?id=…
  if (first === "profile.php") {
    const id = url.searchParams.get("id") ?? "";
    return FB_ID.test(id) ? fbResult("id", id) : FAIL;
  }
  // facebook.com/people/<Ім'я>/<id>
  if (first === "people") {
    const id = segments[2] ?? "";
    return FB_ID.test(id) ? fbResult("id", id) : FAIL;
  }
  // facebook.com/messages/t/<id> · messenger.com/t/<id> · m.me/<id або ім'я>
  let candidate: string | undefined = first;
  if (first === "messages" && segments[1] === "t") candidate = segments[2];
  else if (first === "t") candidate = segments[1];

  const value = candidate?.toLowerCase() ?? "";
  if (FB_RESERVED.has(value)) return FAIL;
  if (FB_ID.test(value)) return fbResult("id", value);
  if (FB_USERNAME.test(value)) return fbResult("username", value);
  return FAIL;
}
