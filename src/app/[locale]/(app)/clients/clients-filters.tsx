"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { SOURCES, STATUSES } from "@/lib/inquiry";

// Поле пошуку й кнопки-фільтри. Пишуть стан в адресу (?q=&status=&source=),
// список (серверний компонент) перечитується сам. Пошук — через 300 мс після останньої літери.
// Повторне натискання вибраного фільтра його знімає.

export function ClientsFilters() {
  const t = useTranslations("Clients");
  const tInquiry = useTranslations("Inquiry");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const status = searchParams.get("status");
  const source = searchParams.get("source");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const qs = next.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  function onQueryChange(value: string) {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => update({ q: value.trim() || null }), 300);
  }

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const chip = (active: boolean) =>
    `shrink-0 h-9 rounded-full px-3.5 text-[13px] font-bold whitespace-nowrap ${
      active ? "bg-ink text-white" : "bg-white text-muted border border-line"
    }`;

  return (
    <div className="flex flex-col gap-2.5" aria-busy={pending}>
      <label className="relative block">
        <span className="sr-only">{t("search")}</span>
        <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={t("searchPlaceholder")}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          className="h-12 w-full rounded-xl border border-line bg-white pl-10 pr-4 text-base outline-none focus:border-accent"
        />
      </label>

      <div role="group" aria-label={t("filterStatus")} className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => update({ status: status === s ? null : s })}
            className={chip(status === s)}
          >
            {tInquiry(`status.${s}`)}
          </button>
        ))}
      </div>

      <div role="group" aria-label={t("filterSource")} className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
        {SOURCES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={source === s}
            onClick={() => update({ source: source === s ? null : s })}
            className={chip(source === s)}
          >
            {tInquiry(`source.${s}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
