import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SiteShell } from "@/components/site/site-shell";
import { PRIVACY, type PrivacyLocale } from "@/content/privacy";

// Політика конфіденційності (leoluxe.pl/<мова>/privacy). Текст і версія — src/content/privacy.ts.
// Сторінка статична: готується під час збірки для pl / uk / ru.

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as PrivacyLocale;
  return {
    title: `${PRIVACY[locale].title} — Leo Luxe`,
    robots: { index: false, follow: false }, // індексація — разом із лендингом (R3)
    // Сайт — не PWA: маніфест і «На початковий екран» лише в застосунку (app.leoluxe.pl)
    manifest: null,
    appleWebApp: null,
  };
}

export default async function PrivacyPage() {
  const locale = (await getLocale()) as PrivacyLocale;
  const t = await getTranslations("PrivacyPage");
  const content = PRIVACY[locale];

  return (
    <SiteShell path="/privacy">
      <article className="flex flex-col gap-6">
        <div>
          <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.02em]">{content.title}</h1>
          <p className="mt-1 text-[13px] font-semibold text-muted">{content.updated}</p>
        </div>

        {content.sections.map((section) => (
          <section key={section.heading} className="flex flex-col gap-2">
            <h2 className="text-[17px] font-bold">{section.heading}</h2>
            {section.paragraphs.map((p) => (
              <p key={p} className="text-[15px] leading-relaxed">
                {p}
              </p>
            ))}
          </section>
        ))}

        <Link href="/zapis" className="text-[15px] font-bold text-accent underline">
          ← {t("back")}
        </Link>
      </article>
    </SiteShell>
  );
}
