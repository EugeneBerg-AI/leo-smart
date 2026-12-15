"use client";

import { ErrorScreen } from "@/components/error-screen";

// Помилка на екрані застосунку (список, картка…): нижнє меню лишається, бо макет (app) цілий.
// Next 16: проп для повтору називається retry (раніше — reset).
export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen retry={retry} />;
}
