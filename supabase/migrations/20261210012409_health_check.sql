-- R0.2 · Перша міграція Leo Smart: службова функція для GET /api/health.
--
-- Навіщо: перевірити, що PostgreSQL справді відповідає (а не лише API-шлюз Supabase).
-- Сервер Next.js викликає її через Data API: supabase.rpc('health_check') з secret key.
--
-- Таблиць тут немає навмисно: схема R1 (8 таблиць) — окремими міграціями в релізі R1.

create function public.health_check()
returns timestamptz
language sql
stable                 -- нічого не змінює в базі, лише читає поточний час
security invoker       -- виконується з правами того, хто викликає (не власника функції)
set search_path = ''   -- захист від підміни об'єктів через search_path
as $$
  select now();
$$;

comment on function public.health_check() is
  'Leo Smart: перевірка з''єднання з базою для GET /api/health. Повертає now(). Доступ лише service_role.';

-- За замовчуванням PostgreSQL дає EXECUTE на нові функції ролі PUBLIC,
-- а Supabase — ще й anon та authenticated. Публічно викликати цю функцію не потрібно,
-- тому забираємо доступ у всіх і даємо лише service_role (сервер із secret key).
revoke execute on function public.health_check() from public, anon, authenticated;
grant execute on function public.health_check() to service_role;
