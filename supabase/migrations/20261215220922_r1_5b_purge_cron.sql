-- R1.5b · Строки зберігання (розд. 7.4 v1.3.1): щомісячне видалення застарілих звернень через pg_cron.
--
-- Що запускається: private.purge_expired_inquiries() (міграція 20261215203400, R1.5a) з параметрами
-- за замовчуванням — 24 місяці, не «пробний прогін». Видаляє:
--   * звернення без запису, які не змінювались 24 місяці;
--   * клієнток, у яких після цього нічого не лишилось (без звернень, записів і чинної згоди).
-- Записи (appointments) і клієнтки з візитами НЕ видаляються — це окремий щорічний перегляд.
--
-- Коли: 1-го числа щомісяця о 03:00 UTC (04:00 за Варшавою взимку, 05:00 влітку) —
-- після нічного бекапу (03:00 Europe/Warsaw), тож видалене ще є у вчорашній копії
-- і зникає з копій після ротації (≤ 6 місяців, розд. 11). pg_cron у Supabase рахує час в UTC.
--
-- Від чийого імені: pg_cron запускає завдання від ролі, яка його створила. Міграції виконуються
-- від postgres (власник функції), тож завдання теж працює від postgres — функцію більше
-- ніхто викликати не може (EXECUTE відкликано в R1.5a).
--
-- Як перевірити / подивитись результат (лише читання):
--   select jobname, schedule, username, active from cron.job;
--   select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
-- Історію cron.job_run_details Supabase сам не чистить; при одному запуску на місяць це ~12 рядків на рік —
-- окреме завдання очищення не потрібне.
-- Пробний прогін вручну (без видалення; лише від postgres, напр. SQL Editor у панелі Supabase):
--   select * from private.purge_expired_inquiries(24, true);

-- 1. Розширення pg_cron (у Supabase — у схемі pg_catalog, завдання зберігаються в схемі cron).
--    SQL і права — за документацією Supabase (supabase.com/docs/guides/cron/install, звірено 15.12.2026).
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

-- 2. Завдання. cron.schedule з назвою оновлює наявне завдання з тією ж назвою —
--    повторне застосування міграції не створить дубль.
select cron.schedule(
  'purge-expired-inquiries',
  '0 3 1 * *',
  $$select * from private.purge_expired_inquiries();$$
);
