#!/usr/bin/env bash
# Збирає образ бекапу leo-backup:<git-sha> на Mac під сервер (linux/amd64).
# Використання (з кореня проєкту):  ./deploy/backup/build.sh
set -euo pipefail
cd "$(dirname "$0")"

TAG="$(git rev-parse --short HEAD)"
[[ -z "$(git status --porcelain -- .)" ]] || TAG="${TAG}-dirty"

echo "Збираю leo-backup:${TAG} (linux/amd64)…"
docker build --platform linux/amd64 -t "leo-backup:${TAG}" -t leo-backup:latest .
echo "Готово: leo-backup:${TAG}"
docker image inspect "leo-backup:${TAG}" --format 'Архітектура: {{.Architecture}} · Розмір: {{.Size}} байт'
