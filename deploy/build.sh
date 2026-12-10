#!/usr/bin/env bash
# Збирає Docker-образ Leo Smart на Mac під сервер (linux/amd64).
#
# Використання (з кореня проєкту):  ./deploy/build.sh
# Результат: локальний образ leo-smart:<git-sha> (і leo-smart:latest).
#
# Публічні NEXT_PUBLIC_* значення береться з .env.local і передаються як build-аргументи.
# Значення НЕ друкуються. SUPABASE_SECRET_KEY у збірку не передається.

set -euo pipefail

cd "$(dirname "$0")/.."

ENV_FILE=".env.local"
[[ -f "$ENV_FILE" ]] || { echo "Немає $ENV_FILE" >&2; exit 1; }

# Читаємо одне значення з .env.local без виконання файлу як скрипта
read_var() {
  grep -E "^$1=" "$ENV_FILE" | tail -n1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'
}

SUPABASE_URL="$(read_var NEXT_PUBLIC_SUPABASE_URL)"
SUPABASE_PUBLISHABLE_KEY="$(read_var NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)"
[[ -n "$SUPABASE_URL" && -n "$SUPABASE_PUBLISHABLE_KEY" ]] || {
  echo "У $ENV_FILE немає NEXT_PUBLIC_SUPABASE_URL або NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" >&2
  exit 1
}

# Тег = короткий хеш коміту; якщо є незакомічені зміни — суфікс -dirty
TAG="$(git rev-parse --short HEAD)"
if [[ -n "$(git status --porcelain)" ]]; then
  TAG="${TAG}-dirty"
fi

echo "Збираю leo-smart:${TAG} (linux/amd64)…"
docker build \
  --platform linux/amd64 \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="$SUPABASE_URL" \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$SUPABASE_PUBLISHABLE_KEY" \
  -t "leo-smart:${TAG}" \
  -t "leo-smart:latest" \
  .

echo "Готово: leo-smart:${TAG}"
docker image inspect "leo-smart:${TAG}" --format 'Архітектура: {{.Architecture}} · Розмір: {{.Size}} байт'
