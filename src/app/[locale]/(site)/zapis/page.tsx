import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { SiteShell } from "@/components/site/site-shell";
import { InquiryForm } from "@/components/site/inquiry-form";
import { getPublicServices } from "@/lib/public-services";
import { TURNSTILE_ACTION, turnstileSiteKey } from "@/lib/turnstile";
import { PRIVACY, type PrivacyLocale } from "@/content/privacy";

// Публічна форма заявки (leoluxe.pl/<мова>/zapis) — розд. 5.2 v1.2, R1.5.
//
// Заголовок і тексти — статична частина (готується під час збірки).
// Список послуг читається з бази під час запиту (у Docker-збірці немає secret key),
// тому форма — усередині <Suspense> з await connection() (Next 16 Cache Components).

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("PublicForm");
  return {
    title: t("metaTitle"),
    robots: { index: false, follow: false }, // індексація — разом із лендингом (R3)
    // Сайт — не PWA: маніфест і «На початковий екран» лише в застосунку (app.leoluxe.pl)
    manifest: null,
    appleWebApp: null,
  };
}

async function FormWithServices() {
  await connection();
  const locale = await getLocale();
  const services = await getPublicServices(locale);
  const privacy = PRIVACY[locale as PrivacyLocale];

  return (
    <InquiryForm
      services={services}
      turnstileSiteKey={turnstileSiteKey()} // читається під час запиту — образ не перезбирати
      turnstileAction={TURNSTILE_ACTION}
      texts={{
        formCheckbox: privacy.formCheckbox,
        formCheckboxLink: privacy.formCheckboxLink,
        marketingCheckbox: privacy.marketingCheckbox,
        formNotice: privacy.formNotice,
      }}
    />
  );
}

export default async function ZapisPage() {
  const t = await getTranslations("PublicForm");

  return (
    <SiteShell path="/zapis">
      <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.02em]">{t("title")}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">{t("lead")}</p>

      <div className="mt-6">
        <Suspense fallback={<div className="h-[640px] animate-pulse rounded-2xl bg-chip" />}>
          <FormWithServices />
        </Suspense>
      </div>
    </SiteShell>
  );
}
