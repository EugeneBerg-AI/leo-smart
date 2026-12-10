import { defineRouting } from "next-intl/routing";

// Мови застосунку й сайту: польська (основна), українська, російська
export const routing = defineRouting({
  locales: ["pl", "uk", "ru"],
  defaultLocale: "pl",
});
