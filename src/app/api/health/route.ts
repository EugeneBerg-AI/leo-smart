import { connection } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";

// GET /api/health — перевірка, що застосунок живий і бачить базу (для Docker / моніторингу).
//
// Відповідь:
//   200 { status: "ok",       checks: { database: "ok" } }
//   503 { status: "degraded", checks: { database: "error" } }
// Назовні — лише "ok" / "error". Деталі помилки — тільки в серверному лозі.

type CheckResult = "ok" | "error";

// Скільки чекаємо на базу, перш ніж вважати її недоступною
const DB_TIMEOUT_MS = 3000;

async function checkDatabase(): Promise<CheckResult> {
  try {
    const supabase = createAdminClient();
    // public.health_check() — міграція 20261210012409_health_check.sql; повертає now()
    const { error } = await supabase
      .rpc("health_check")
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));

    if (error) {
      console.error("[health] database check failed:", error.code ?? "unknown", error.message);
      return "error";
    }
    return "ok";
  } catch (err) {
    // Немає змінних оточення, таймаут, мережа
    const reason = err instanceof Error ? `${err.name}: ${err.message}` : "unknown error";
    console.error("[health] database check threw:", reason);
    return "error";
  }
}

export async function GET() {
  // Без цього Next зібрав би відповідь один раз під час build і віддавав би старий результат
  await connection();

  const database = await checkDatabase();
  const ok = database === "ok";

  return Response.json(
    {
      status: ok ? "ok" : "degraded",
      service: "leo-smart",
      time: new Date().toISOString(),
      checks: { database },
    },
    {
      status: ok ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
