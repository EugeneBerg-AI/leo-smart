"use client";

import { useEffect, useRef, type RefObject } from "react";

// Віджет Cloudflare Turnstile (явний рендер, без нових бібліотек).
// Документація (звірено 15.12.2026): developers.cloudflare.com/turnstile/get-started/client-side-rendering/
//
// * Скрипт api.js підвантажується один раз на сторінку, лише там, де є форма.
// * appearance "interaction-only": більшість людей віджет не бачать — він з'являється лише тоді,
//   коли Cloudflare просить підтвердити вручну.
// * Токен віддаємо батьківській формі (onToken); він живе 5 хв і перевіряється один раз.
//   controlRef.current.reset() — отримати новий токен (після кожної невдалої відправки).

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("no turnstile")));
    script.onerror = () => {
      scriptPromise = null; // дозволити повторну спробу при наступному монтуванні
      reject(new Error("turnstile script failed"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export type TurnstileControl = { reset: () => void };

type Props = {
  siteKey: string;
  action: string;
  language: string;
  onToken: (token: string) => void;
  controlRef: RefObject<TurnstileControl | null>;
};

export function TurnstileWidget({ siteKey, action, language, onToken, controlRef }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Останній onToken — без перерендеру віджета при кожній зміні батьківського стану
  const onTokenRef = useRef(onToken);
  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    let widgetId: string | null = null;
    let cancelled = false;

    loadTurnstile()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        widgetId = api.render(containerRef.current, {
          sitekey: siteKey,
          action,
          language,
          appearance: "interaction-only",
          size: "flexible",
          "response-field": false, // токен передаємо самі (onToken), без прихованого поля віджета
          callback: (token: string) => onTokenRef.current(token),
          "expired-callback": () => onTokenRef.current(""), // refresh-expired "auto" сам візьме новий
          "error-callback": () => onTokenRef.current(""),
        });
        controlRef.current = {
          reset: () => {
            onTokenRef.current("");
            if (widgetId) api.reset(widgetId);
          },
        };
      })
      .catch(() => {
        // Скрипт заблоковано (мережа / блокувальник): токена не буде, сервер відповість «підтвердьте…»
        onTokenRef.current("");
      });

    return () => {
      cancelled = true;
      controlRef.current = null;
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [siteKey, action, language, controlRef]);

  return <div ref={containerRef} className="min-h-0" />;
}
