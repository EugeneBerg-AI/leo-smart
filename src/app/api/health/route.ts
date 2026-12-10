import { connection } from "next/server";

// GET /api/health — перевірка, що застосунок живий (для Docker/моніторингу).
// У R0.2 сюди додасться перевірка з'єднання з Supabase.
export async function GET() {
  // Без цього Next зібрав би відповідь один раз під час build і віддавав би старий час
  await connection();

  return Response.json(
    {
      status: "ok",
      service: "leo-smart",
      time: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
