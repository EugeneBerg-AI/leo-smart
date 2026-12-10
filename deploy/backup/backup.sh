#!/usr/bin/env bash
# Leo Smart — бекап бази Supabase: pg_dump → перевірка → age → Google Drive → ротація → Telegram.
#
# Режими (аргумент):
#   backup  — зробити бекап (за замовчуванням; systemd timer щодня о 03:00 Europe/Warsaw)
#   check   — тривога в Telegram, якщо найновішому бекапу в Drive понад MAX_AGE_HOURS годин
#   test    — лише тестове повідомлення в Telegram (перевірка налаштувань)
#
# Змінні оточення (з /opt/leo-backup/.env на VPS, не в Git):
#   PGHOST PGPORT PGUSER PGDATABASE PGPASSWORD PGSSLMODE — підключення ролі leo_backup
#   TELEGRAM_BOT_TOKEN TELEGRAM_CHAT_ID                   — куди писати
#   HC_PING_URL (необов'язково)                           — healthchecks.io, зовнішній «пульс»
#   RCLONE_REMOTE (необов'язково, за замовч. gdrive:LeoSmart-backups)
#
# Файли, що монтуються в контейнер:
#   /etc/leo-backup/age-recipient.txt — ПУБЛІЧНИЙ ключ age (розшифрувати сервер не може)
#   /config/rclone/rclone.conf        — доступ rclone до Google Drive (scope drive.file)
#   /work                             — tmpfs: незашифрований дамп живе лише в пам'яті

set -Eeuo pipefail

MODE="${1:-backup}"
REMOTE="${RCLONE_REMOTE:-gdrive:LeoSmart-backups}"
RECIPIENT_FILE=/etc/leo-backup/age-recipient.txt
WORK=/work
KEEP_DAILY=7
KEEP_WEEKLY=4
KEEP_MONTHLY=6
MAX_AGE_HOURS=36
PREFIX=leo-smart_

STEP="старт"
LOG="$WORK/run.log"

# ---------- допоміжне ----------

log() { echo "[$(date '+%F %T')] $*"; }

# Надіслати повідомлення в Telegram. Токен іде через curl -K (stdin), а не в аргументах процесу.
tg() {
  if [[ -z "${TELEGRAM_BOT_TOKEN:-}" || -z "${TELEGRAM_CHAT_ID:-}" ]]; then
    log "Telegram не налаштовано — повідомлення не надіслано"; return 0
  fi
  printf 'url = "https://api.telegram.org/bot%s/sendMessage"\n' "$TELEGRAM_BOT_TOKEN" \
    | curl -sS --max-time 20 --retry 3 -o /dev/null -K - \
        --data-urlencode "chat_id=${TELEGRAM_CHAT_ID}" \
        --data-urlencode "text=$1" \
    || log "Не вдалося надіслати в Telegram"
}

# Пінг healthchecks.io: "" = успіх, "/start" = почали, "/fail" = помилка. Без URL — нічого.
hc() {
  [[ -n "${HC_PING_URL:-}" ]] || return 0
  curl -fsS --max-time 10 --retry 3 -o /dev/null "${HC_PING_URL}$1" || log "healthchecks недоступний"
}

human_size() { awk -v b="$1" 'BEGIN{ if (b>=1048576) printf "%.1f MB", b/1048576; else if (b>=1024) printf "%.1f KB", b/1024; else printf "%d B", b }'; }

# Список бекапів у папці Drive, від найновішого (за назвою: дата в назві)
list_backups() {
  rclone lsf "$REMOTE/$1" --files-only --include "${PREFIX}*.dump.age" 2>/dev/null | sort -r
}

# Залишити KEEP найновіших файлів у папці, решту видалити (у кошик Drive, 30 днів)
rotate() {
  local dir="$1" keep="$2" f
  list_backups "$dir" | tail -n +"$((keep + 1))" | while read -r f; do
    [[ -n "$f" ]] || continue
    log "Ротація: видаляю $dir/$f"
    rclone deletefile "$REMOTE/$dir/$f"
  done
}

# Дата (YYYY-MM-DD) з назви leo-smart_2026-12-10_0300.dump.age
date_from_name() { local n="${1#"$PREFIX"}"; echo "${n:0:10}"; }

# ---------- режим backup ----------

on_exit() {
  local rc=$?
  rm -f "$WORK"/*.dump "$WORK"/*.age 2>/dev/null || true
  if [[ "$MODE" == backup && $rc -ne 0 ]]; then
    local tail_log
    tail_log="$(tail -n 6 "$LOG" 2>/dev/null | cut -c1-200)"
    tg "❌ Leo Smart: бекап НЕ вдався
Крок: ${STEP} (код ${rc})
$(date '+%F %H:%M')
${tail_log}"
    hc "/fail"
  fi
  exit "$rc"
}

do_backup() {
  local start name size toc_count users_ok newest_w newest_m week_ago this_month
  start=$(date +%s)
  name="${PREFIX}$(date +%Y-%m-%d_%H%M).dump.age"
  hc "/start"

  STEP="перевірка налаштувань"
  [[ -s "$RECIPIENT_FILE" ]] || { log "Немає публічного ключа age: $RECIPIENT_FILE"; return 1; }
  [[ -n "${PGPASSWORD:-}" ]] || { log "Немає PGPASSWORD"; return 1; }

  STEP="pg_dump"
  log "pg_dump → $WORK/db.dump"
  # -Fc: власний стиснений формат (pg_restore вміє вибирати схеми/таблиці)
  # Схеми: public (наші таблиці), auth (користувачі входу), storage (метадані файлів, з R4)
  pg_dump --format=custom --compress=6 --lock-wait-timeout=60s \
    --schema=public --schema=auth --schema=storage \
    --file="$WORK/db.dump"

  STEP="перевірка дампу"
  toc_count=$(pg_restore --list "$WORK/db.dump" | grep -vc '^;')
  users_ok=$(pg_restore --list "$WORK/db.dump" | grep -c 'TABLE DATA auth users ' || true)
  log "У дампі об'єктів: $toc_count; дані auth.users: $users_ok"
  [[ "$toc_count" -gt 10 && "$users_ok" -ge 1 ]] || { log "Дамп підозріло малий або без auth.users"; return 1; }

  STEP="шифрування age"
  age --encrypt --recipients-file "$RECIPIENT_FILE" --output "$WORK/$name" "$WORK/db.dump"
  rm -f "$WORK/db.dump"
  [[ "$(head -c 21 "$WORK/$name")" == "age-encryption.org/v1" ]] || { log "Файл не схожий на age"; return 1; }
  size=$(stat -c %s "$WORK/$name")

  STEP="вивантаження в Google Drive"
  log "rclone → $REMOTE/daily/$name ($(human_size "$size"))"
  rclone copyto "$WORK/$name" "$REMOTE/daily/$name" --retries 3 --low-level-retries 10
  rm -f "$WORK/$name"

  STEP="щотижнева / щомісячна копія"
  week_ago=$(date -d "@$(( $(date +%s) - 6 * 86400 ))" +%F)
  this_month=$(date +%Y-%m)
  newest_w=$(list_backups weekly | sed -n 1p)
  newest_m=$(list_backups monthly | sed -n 1p)
  # Щотижнева: якщо остання щотижнева старша за 6 днів (або її немає)
  if [[ -z "$newest_w" || "$(date_from_name "$newest_w")" < "$week_ago" ]]; then
    log "Копія в weekly/"
    rclone copyto "$REMOTE/daily/$name" "$REMOTE/weekly/$name"
  fi
  # Щомісячна: якщо в цьому місяці ще немає
  if [[ -z "$newest_m" || "$(date_from_name "$newest_m" | cut -c1-7)" != "$this_month" ]]; then
    log "Копія в monthly/"
    rclone copyto "$REMOTE/daily/$name" "$REMOTE/monthly/$name"
  fi

  STEP="ротація"
  rotate daily "$KEEP_DAILY"
  rotate weekly "$KEEP_WEEKLY"
  rotate monthly "$KEEP_MONTHLY"

  STEP="звіт"
  local dur=$(( $(date +%s) - start ))
  local nd nw nm
  nd=$(list_backups daily | grep -c . || true)
  nw=$(list_backups weekly | grep -c . || true)
  nm=$(list_backups monthly | grep -c . || true)
  log "Готово за ${dur} с"
  tg "✅ Leo Smart: бекап OK
${name}
Розмір: $(human_size "$size") · ${dur} с
У Drive: щоденних ${nd}, щотижневих ${nw}, щомісячних ${nm}"
  hc ""
}

# ---------- режим check ----------

do_check() {
  local line newest ts age_h
  if ! line=$(rclone lsf "$REMOTE/daily" --files-only --include "${PREFIX}*.dump.age" --format "tp" 2>&1 | sort -r | sed -n 1p); then
    tg "⚠️ Leo Smart: перевірка бекапів не змогла прочитати Google Drive
${line:0:300}"; return 1
  fi
  if [[ -z "$line" ]]; then
    tg "⚠️ Leo Smart: у Google Drive НЕМАЄ жодного бекапу (daily/)"; return 1
  fi
  ts="${line%%;*}"; newest="${line#*;}"
  age_h=$(( ( $(date +%s) - $(date -d "$ts" +%s) ) / 3600 ))
  log "Найновіший бекап: $newest ($age_h год тому)"
  if (( age_h > MAX_AGE_HOURS )); then
    tg "🚨 Leo Smart: свіжого бекапу немає вже ${age_h} год (поріг ${MAX_AGE_HOURS})
Останній: ${newest}"
    return 1
  fi
}

# ---------- запуск ----------

mkdir -p "$WORK"
case "$MODE" in
  backup)
    trap on_exit EXIT
    # Увесь вивід — і в журнал systemd, і в $LOG (для короткого хвоста в Telegram при помилці)
    exec > >(tee "$LOG") 2>&1
    do_backup
    ;;
  check) do_check ;;
  test)  tg "Leo Smart: тест сповіщень з контейнера бекапу ✅ $(date '+%F %H:%M')" ;;
  *) echo "Невідомий режим: $MODE (backup | check | test)" >&2; exit 2 ;;
esac
