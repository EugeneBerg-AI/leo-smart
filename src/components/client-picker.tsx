"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { findClients, type ClientOption } from "@/lib/appointment-actions";

// Вибір клієнтки для нового звернення: пошук (та сама RPC search_clients, що й у формі запису)
// → дотик відкриває картку клієнтки з розгорнутою формою «Нове звернення».
// Унизу завжди «+ Нова клієнтка» — більшість звернень від нових людей з Facebook.
export function ClientPicker() {
  const t = useTranslations("NewInquiryPage");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ClientOption[]>([]);
  const [searching, startSearch] = useTransition();

  // Пошук з невеликою затримкою (не на кожну літеру)
  useEffect(() => {
    if (query.trim().length < 2) return;
    const timer = setTimeout(() => {
      startSearch(async () => setResults(await findClients(query)));
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const shown = query.trim().length >= 2 ? results : [];

  return (
    <div className="flex flex-col gap-3">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("searchPlaceholder")}
        aria-label={t("searchLabel")}
        autoComplete="off"
        autoFocus
        className="h-12 w-full rounded-xl border border-line bg-white px-4 text-base outline-none focus:border-accent"
      />
      {shown.length > 0 && (
        <ul className="flex flex-col rounded-xl bg-white px-4">
          {shown.map((c, i) => (
            <li key={c.id} className={i > 0 ? "border-t border-chip" : undefined}>
              <Link
                href={{ pathname: `/clients/${c.id}`, query: { add: "inquiry" } }}
                className="flex flex-col gap-0.5 py-3"
              >
                <span className="text-[15px] font-bold">{c.name}</span>
                {c.phone && <span className="text-[13px] text-muted">{c.phone}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!searching && query.trim().length >= 2 && shown.length === 0 && (
        <span className="text-sm text-muted">{t("noClients")}</span>
      )}
      <Link
        href="/clients/new"
        className="flex h-12 items-center justify-center rounded-xl bg-accent text-sm font-bold text-white"
      >
        {t("newClient")}
      </Link>
    </div>
  );
}
