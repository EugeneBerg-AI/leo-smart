"use client";

import { useTranslations } from "next-intl";

// Екран «Немає зв'язку» для error.tsx: Ірина бачить зрозуміле пояснення і кнопку повтору
// замість порожнього екрана (напр. коли телефон без інтернету або база не відповідає).
// Текст помилки не показуємо і не логуємо в браузері — він може містити дані клієнток.
export function ErrorScreen({ retry }: { retry: () => void }) {
  const t = useTranslations("Error");

  return (
    <main className="flex flex-1 flex-col justify-center px-5 py-10">
      <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-white p-6 text-center">
        <span className="text-base font-bold">{t("title")}</span>
        <span className="text-[13px] text-muted">{t("text")}</span>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-2 h-12 w-full rounded-xl bg-ink text-base font-bold text-white"
        >
          {t("retry")}
        </button>
      </div>
    </main>
  );
}
