-- R0.5 · Роль для нічного бекапу (pg_dump) — лише читання.
--
-- Навіщо: скрипт бекапу на VPS не повинен ходити в базу як postgres (повні права).
-- Окрема роль leo_backup може тільки читати: якщо пароль з VPS витече,
-- зловмисник зможе прочитати дані, але не змінити й не видалити їх.
--
-- ПАРОЛЯ ТУТ НЕМАЄ навмисно (міграція потрапляє в Git).
-- Без пароля роль не може увійти. Пароль генерується на VPS і зберігається
-- лише в /opt/leo-backup/.env; у базу передається тільки його SCRAM-хеш
-- окремою командою (див. docs/runbooks/backup.md).

create role leo_backup
  login              -- може підключатися (коли з'явиться пароль)
  bypassrls          -- pg_dump має бачити ВСІ рядки; без цього RLS приховала б дані,
                     -- і pg_dump завершився б помилкою (він вимикає row_security)
  nosuperuser
  nocreatedb
  nocreaterole
  noreplication
  connection limit 3;

comment on role leo_backup is
  'Leo Smart: лише читання для нічного pg_dump (R0.5). Пароль — у /opt/leo-backup/.env на VPS.';

-- Вбудована роль PostgreSQL (з v14): SELECT на всі таблиці/представлення/послідовності
-- і USAGE на всі схеми, включно з тими, що з'являться пізніше (auth, public, storage…).
-- Права на INSERT/UPDATE/DELETE/DDL вона НЕ дає.
grant pg_read_all_data to leo_backup;

-- Подвійний захист: навіть якщо колись роль отримає зайве право,
-- кожна транзакція цієї ролі за замовчуванням лише для читання.
alter role leo_backup set default_transaction_read_only = on;

-- Захист від «завислого» бекапу: запит довше 15 хв обривається.
alter role leo_backup set statement_timeout = '15min';
alter role leo_backup set idle_in_transaction_session_timeout = '5min';
