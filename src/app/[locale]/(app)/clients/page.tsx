import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ScreenHeader, EmptyCard } from "@/components/screen-header";
import { getStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { initials, isSource, isStatus, statusTone } from "@/lib/inquiry";
import { ClientsFilters } from "./clients-filters";

// «Клієнтки»: пошук (ім'я, телефон, посилання) і фільтри за статусом / джерелом
// ОСТАННЬОГО звернення (рішення 14.12). Дані — RPC search_clients (RLS діє).
// Стан пошуку — в адресі (?q=&status=&source=), тому «назад» повертає той самий список.
// searchParams читаємо лише всередині <Suspense> (Next 16 instant navigation).

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ClientsPage({ searchParams }: { searchParams: SearchParams }) {
  const t = useTranslations("Clients");

  return (
    <>
      <ScreenHeader
        title={t("title")}
        action={
          <Link
            href="/clients/new"
            aria-label={t("add")}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-white"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </Link>
        }
      />
      <main className="flex flex-col gap-3 px-5 pb-4 pt-1">
        <Suspense fallback={<div className="h-[136px]" />}>
          <ClientsFilters />
        </Suspense>
        <Suspense fallback={<ListSkeleton />}>
          <ClientsList searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function ClientsList({ searchParams }: { searchParams: SearchParams }) {
  await getStaff();
  const params = await searchParams;
  const q = first(params.q)?.trim().slice(0, 100) || undefined;
  const status = first(params.status);
  const source = first(params.source);

  const supabase = await createClient();
  const [{ data, error }, t, tInquiry] = await Promise.all([
    supabase.rpc("search_clients", {
      p_query: q,
      p_status: isStatus(status) ? status : undefined,
      p_source: isSource(source) ? source : undefined,
    }),
    getTranslations("Clients"),
    getTranslations("Inquiry"),
  ]);

  if (error) {
    console.error("search_clients failed", error.code); // без запиту (може містити телефон)
    throw new Error("Clients search failed");
  }

  if (!data.length) {
    const filtered = Boolean(q || status || source);
    return <EmptyCard title={filtered ? t("noResults") : t("emptyTitle")} text={filtered ? undefined : t("emptyText")} />;
  }

  return (
    <ul className="flex flex-col rounded-2xl bg-white px-4">
      {data.map((c, i) => (
        <li key={c.id} className={i > 0 ? "border-t border-chip" : undefined}>
          <Link href={`/clients/${c.id}`} className="flex items-center gap-3 py-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[15px] font-extrabold text-accent">
              {initials(c.first_name, c.last_name)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="truncate text-[15px] font-bold">
                {c.first_name} {c.last_name}
              </span>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                {c.inquiry_status ? (
                  <span className={`rounded-lg px-2 py-0.5 text-xs font-bold ${statusTone(c.inquiry_status)}`}>
                    {tInquiry(`status.${c.inquiry_status}`)}
                  </span>
                ) : (
                  <span>{t("noInquiry")}</span>
                )}
                {c.inquiry_source && <span>{tInquiry(`source.${c.inquiry_source}`)}</span>}
                {c.primary_phone && <span className="whitespace-nowrap">{c.primary_phone}</span>}
              </span>
            </span>
            {c.possible_duplicate_of && (
              <span className="shrink-0 rounded-lg bg-accent-soft px-2 py-0.5 text-xs font-bold text-accent">
                {t("duplicate")}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ListSkeleton() {
  return <div aria-busy="true" className="h-40 rounded-2xl bg-white/60" />;
}
