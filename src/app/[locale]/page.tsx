import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

// Тимчасова заглушка головної сторінки (R0). Справжні екрани — з R1 за макетом.
export default function HomePage() {
  const t = useTranslations("HomePage");

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Leo Smart</h1>
      <p className="max-w-md text-lg text-neutral-600">{t("subtitle")}</p>
      <nav className="flex gap-4 text-sm" aria-label={t("language")}>
        {routing.locales.map((locale) => (
          <Link
            key={locale}
            href="/"
            locale={locale}
            className="rounded-full border border-neutral-300 px-3 py-1 uppercase hover:bg-neutral-100"
          >
            {locale}
          </Link>
        ))}
      </nav>
    </main>
  );
}
