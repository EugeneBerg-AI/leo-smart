import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

// Оболонка публічних сторінок leoluxe.pl (форма, політика): назва студії, мови, посилання на політику.
// Серверний компонент без хуків адреси: шлях поточної сторінки передає сама сторінка (path),
// тож перемикач мов веде на ту саму сторінку іншою мовою.

type Props = { path: "/zapis" | "/privacy"; children: ReactNode };

export async function SiteShell({ path, children }: Props) {
  const locale = await getLocale();
  const t = await getTranslations("PublicSite");
  const tLang = await getTranslations("Lang");

  return (
    <div className="flex flex-1 flex-col px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <header className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[20px] font-extrabold tracking-[-0.02em]">{t("brand")}</div>
            <div className="text-[13px] font-semibold text-muted">{t("tagline")}</div>
          </div>
          <nav aria-label={t("language")} className="flex gap-1">
            {routing.locales.map((l) => (
              <Link
                key={l}
                href={path}
                locale={l}
                aria-current={l === locale ? "page" : undefined}
                className={`rounded-lg px-2.5 py-1.5 text-[13px] font-bold ${
                  l === locale ? "bg-ink text-white" : "bg-chip text-muted"
                }`}
              >
                {tLang(l)}
              </Link>
            ))}
          </nav>
        </header>

        <main className="mt-8 flex-1">{children}</main>

        <footer className="mt-10 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-4 text-[13px] text-muted">
          <span>© Leo Luxe Iryna Protkina</span>
          {path === "/privacy" ? (
            <Link href="/zapis" className="underline">
              {t("form")}
            </Link>
          ) : (
            <Link href="/privacy" className="underline">
              {t("privacy")}
            </Link>
          )}
        </footer>
      </div>
    </div>
  );
}
