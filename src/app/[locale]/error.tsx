"use client";

import { ErrorScreen } from "@/components/error-screen";

// Помилка в самому макеті (app) — напр. перевірка профілю не дійшла до бази.
// error.tsx не ловить помилки макета свого рівня, тому потрібен цей — на рівень вище.
export default function LocaleError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen retry={retry} />;
}
