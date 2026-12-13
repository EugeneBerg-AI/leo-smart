#!/usr/bin/env bash
# Leo Smart — тест відновлення бекапу на Mac (щомісяця, розд. 11 v1.3.1).
#
# Що робить:
#   1. Бере файл leo-smart_*.dump.age (аргумент або найновіший у ~/Downloads).
#   2. Піднімає тимчасовий PostgreSQL 17 у Docker (без портів назовні).
#   3. Розшифровує файл ключем age (запитає ПАРОЛЬ до ~/.config/leo-smart/backup-identity.age)
#      і одразу передає в pg_restore — розшифрований дамп на диск НЕ пишеться.
#   4. Перевіряє auth.users / auth.identities, кількість таблиць і рядків, рахує час.
#
# Використання:  ./deploy/backup/restore-test.sh [шлях/до/файлу.dump.age]
# Після перевірки контейнер лишається (щоб можна було подивитися), прибрати:
#   docker rm -f leo-restore-test
set -euo pipefail

IDENTITY="$HOME/.config/leo-smart/backup-identity.age"
CONTAINER=leo-restore-test
IMAGE=postgres:17-alpine
DB=restore_test

FILE="${1:-$(ls -t "$HOME"/Downloads/leo-smart_*.dump.age 2>/dev/null | head -n1 || true)}"
[[ -n "$FILE" && -f "$FILE" ]] || { echo "❌ Не знайдено файл бекапу (leo-smart_*.dump.age у ~/Downloads або аргументом)"; exit 1; }
[[ -f "$IDENTITY" ]] || { echo "❌ Немає ключа $IDENTITY (див. docs/runbooks/restore.md: ключ із Bitwarden)"; exit 1; }
command -v age >/dev/null || { echo "❌ Немає age (див. docs/runbooks/restore.md)"; exit 1; }

echo "Файл: $(basename "$FILE") ($(du -h "$FILE" | cut -f1))"
START=$(date +%s)

echo "→ Тимчасовий PostgreSQL 17 у Docker…"
docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
docker run -d --name "$CONTAINER" -e POSTGRES_PASSWORD="$(openssl rand -hex 16)" "$IMAGE" >/dev/null
for _ in $(seq 1 30); do docker exec "$CONTAINER" pg_isready -U postgres -q 2>/dev/null && break; sleep 1; done
docker exec "$CONTAINER" psql -U postgres -qc "create database $DB" >/dev/null

echo "→ Розшифрування (введіть пароль до backup-identity.age з Bitwarden) і pg_restore…"
ERRLOG=$(mktemp)
T1=$(date +%s)
# --no-owner/--no-privileges: у звичайному PostgreSQL немає ролей Supabase (supabase_auth_admin тощо)
age --decrypt --identity "$IDENTITY" "$FILE" \
  | docker exec -i "$CONTAINER" pg_restore -U postgres -d "$DB" --no-owner --no-privileges 2>"$ERRLOG" \
  || true
T2=$(date +%s)
ERRS=$(grep -c '^pg_restore: error' "$ERRLOG" || true)
echo "   pg_restore: $((T2 - T1)) с, помилок: $ERRS (очікувано: лише про відсутні ролі/розширення Supabase)"
grep '^pg_restore: error' "$ERRLOG" | sed -E 's/^(.{0,160}).*/   · \1/' | sort | uniq -c | sort -rn | head -8 || true
rm -f "$ERRLOG"

echo "→ Перевірка даних…"
docker exec -i "$CONTAINER" psql -U postgres -d "$DB" -X -q <<'SQL'
\pset footer off
select 'auth.users'      as "таблиця", count(*) as "рядків" from auth.users
union all select 'auth.identities', count(*) from auth.identities
union all select 'таблиць у public', count(*) from information_schema.tables where table_schema = 'public'
union all select 'таблиць у auth',   count(*) from information_schema.tables where table_schema = 'auth';
select u.id, left(u.email, 3) || '…' as email, u.created_at, i.provider
from auth.users u left join auth.identities i on i.user_id = u.id
order by u.created_at desc limit 5;
SQL

END=$(date +%s)
echo "✅ Тест завершено. Загальний час відновлення: $((END - START)) с."
echo "Контейнер $CONTAINER лишено для огляду. Прибрати: docker rm -f $CONTAINER"
