import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Manrope } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import "../globals.css";

// Кореневий макет (над ним немає src/app/layout.tsx): тег <html lang> бере мову з адреси

// Шрифт макета. next/font завантажує його під час збірки й віддає з нашого домену —
// браузер Ірини не звертається до Google Fonts.
const manrope = Manrope({
  subsets: ["latin", "latin-ext", "cyrillic"],
  variable: "--font-manrope",
  display: "swap",
});

// Заздалегідь готує сторінки для всіх мов: /pl, /uk, /ru
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Meta");
  return {
    title: t("title"),
    description: t("description"),
    robots: { index: false, follow: false }, // застосунок не для пошукових систем
    manifest: "/manifest.webmanifest",
    // iPhone: «На початковий екран» відкриває застосунок без інтерфейсу Safari
    appleWebApp: { capable: true, title: "Leo Luxe", statusBarStyle: "default" },
    icons: {
      icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
  };
}

// viewportFit "cover" — сторінка займає весь екран iPhone; відступи від «чубчика»
// й нижньої смужки задаємо через env(safe-area-inset-*). Масштабування не забороняємо (доступність).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F7F3EF",
};

export default async function LocaleLayout({
  children,
}: {
  children: ReactNode;
}) {
  const locale = await getLocale();

  return (
    <html lang={locale} className={`${manrope.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
