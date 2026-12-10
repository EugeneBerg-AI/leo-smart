import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // Мінімальний server.js + лише потрібні файли в .next/standalone — для Docker-образу (R0.4)
  output: "standalone",
  // Налаштування шаблону create-next-app 16.5 (Cache Components — стандарт Next 16)
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Плагін next-intl підключає src/i18n/request.ts (мова й переклади для кожного запиту)
const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
