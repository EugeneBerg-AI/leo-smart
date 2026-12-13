# Бекап бази Leo Smart: як влаштовано й як обслуговувати

Оновлено: 13.12.2026 (сесія R0.5). Секретів тут немає. Відновлення — у `restore.md`.

## Схема

```
03:00 Europe/Warsaw (systemd timer на VPS)
  └─ docker run --rm leo-backup:<sha> backup
       pg_dump 17 (роль leo_backup, лише читання, Session pooler IPv4)
       → перевірка дампу (є дані auth.users)          ─┐ незашифрований дамп
       → age (ПУБЛІЧНИЙ ключ, ML-KEM-768 + X25519)      ─┘ лише в tmpfs (RAM)
       → rclone → Google Drive  LeoSmart-backups/daily/   (+ weekly/, monthly/)
       → ротація 7 / 4 / 6
       → Telegram «✅ бекап OK» або «❌ … крок …»  +  пінг healthchecks.io
03:30, 09:30, 15:30, 21:30 — leo-backup-check: найновіший файл у daily/ > 36 год → «🚨» у Telegram
healthchecks.io: немає пінгу > 36 год (1 день + 12 год grace) → лист на email (ловить і падіння VPS)
```

Цілі (розд. 11 v1.3.1): RPO ≤ 24 год, RTO ≤ 4 год. Перший тест відновлення 13.12.2026 — **39 с** (`restore.md`).

## Що де лежить

| Що | Де | Примітки |
|---|---|---|
| Код образу | `deploy/backup/` (`Dockerfile`, `backup.sh`, `build.sh`) | Образ `leo-backup:<git-sha>`, база `postgres:17-alpine3.25` + age 1.4, rclone 1.76 (пакети Alpine) |
| Юніти systemd | `deploy/backup/systemd/` → `/etc/systemd/system/` | `leo-backup.{service,timer}`, `leo-backup-check.{service,timer}` |
| Папка на VPS | `/opt/leo-backup/` (700, root) | `.env` (600), `tag.env` (`BACKUP_TAG=`), `age-recipient.txt` (публічний ключ), `rclone/rclone.conf` (600) |
| Змінні | `deploy/backup/env.example` (шаблон) | Telegram, `PG*` (leo_backup через pooler), `HC_PING_URL` |
| Роль бази | міграція `20261210103158_backup_role.sql` | `leo_backup`: LOGIN, BYPASSRLS, `pg_read_all_data`, read-only за замовч. Пароль лише в `.env` VPS; у базі — SCRAM-хеш |
| Публічний ключ age | `deploy/backup/age-recipient.txt` (у Git) | Розшифрувати ним не можна |
| Приватний ключ age | Bitwarden «Leo Smart — age backup key» + папір; на Mac лише зашифрований паролем `~/.config/leo-smart/backup-identity.age` | **На VPS його немає і не має бути** |
| Google Drive | папка `LeoSmart-backups` (створена rclone) → `daily/`, `weekly/`, `monthly/` | Доступ `drive.file`: rclone бачить лише свої файли. Видалені ротацією файли 30 днів у кошику Drive |
| OAuth-клієнт Google | Google Cloud, проєкт `leo-smart-backup`, клієнт `rclone-vps` (Desktop), статус **In production** | ID/secret — Bitwarden «Leo Smart — Google OAuth rclone». Сторінка для Google: `https://leoluxe.pl/backup-tool/privacy.html` |
| Telegram | бот Leo Smart (токен і chat_id — лише в `/opt/leo-backup/.env` і Bitwarden) | Той самий бот — для сповіщень R1 |
| healthchecks.io | перевірка `leo-smart-backup`, Period 1 day, Grace 12 h, тривога на email | Ping URL — Bitwarden + `.env` (`HC_PING_URL`) |
| Копії `.env` VPS | `~/.config/leo-smart/env-backups/*.age` на Mac + Bitwarden «Leo Smart — VPS env (age)» | Оновлювати при кожній зміні секретів (див. нижче) |

Файли в Drive: `leo-smart_YYYY-MM-DD_HHMM.dump.age` (час — Варшава). Щотижнева копія — якщо остання щотижнева старша за 6 днів; щомісячна — перша в календарному місяці.

## Щоденна перевірка (за потреби)

```bash
ssh leo-vps 'systemctl list-timers "leo-backup*" --no-pager'
```
```bash
ssh leo-vps 'journalctl -u leo-backup -n 15 --no-pager -o cat'
```

## Зробити бекап вручну (напр., перед міграцією з видаленням)

```bash
ssh leo-vps 'systemctl start leo-backup.service && journalctl -u leo-backup -n 8 --no-pager -o cat'
```
Займає ~15–30 с, у Telegram приходить «✅».

## Оновити образ бекапу

1. Змінити `deploy/backup/*`, закомітити.
2. `./deploy/backup/build.sh` → `leo-backup:<sha>`.
3. Доставити й переключити тег (старий запам'ятати для відкату):
   ```bash
   docker save --platform linux/amd64 leo-backup:<sha> | gzip | ssh leo-vps 'gunzip | docker load'
   ```
   ```bash
   ssh leo-vps 'cat /opt/leo-backup/tag.env && echo "BACKUP_TAG=<sha>" > /opt/leo-backup/tag.env && systemctl start leo-backup.service && systemctl show -p Result leo-backup.service'
   ```
4. Якщо змінювались юніти: `scp` у `/etc/systemd/system/`, `systemd-analyze verify …`, `systemctl daemon-reload`.

Відкат: повернути старий `BACKUP_TAG` у `tag.env`.

## Оновити зашифровану копію `.env` (після зміни будь-якого секрету на VPS)

```bash
for f in /opt/leo-smart/.env /opt/leo-backup/.env; do n=$(echo "$f" | cut -d/ -f3); ssh leo-vps "cat $f | docker run --rm -i -v /opt/leo-backup/age-recipient.txt:/r.txt:ro --entrypoint age leo-backup:\$(cut -d= -f2 /opt/leo-backup/tag.env) --encrypt --armor --recipients-file /r.txt" > ~/.config/leo-smart/env-backups/$n.env.$(date +%F).age; done
```
Потім текст файлу → Bitwarden (зберігати останню й попередню). Перевірка: `age -d -i ~/.config/leo-smart/backup-identity.age ФАЙЛ | cut -d= -f1` (лише назви змінних).

## Типові збої

| Повідомлення / симптом | Що перевірити |
|---|---|
| «❌ … Крок: pg_dump» | Supabase доступний? Пароль `leo_backup` не змінювався? Перевірка входу — `restore.md`, розділ «Перевірити роль leo_backup» |
| «❌ … Крок: вивантаження в Google Drive» | Токен rclone відкликано / клієнт OAuth повернуто в Testing (токен живе 7 днів). Перевірка: `ssh leo-vps 'docker run --rm -v /opt/leo-backup/rclone:/config/rclone --entrypoint rclone leo-backup:$(cut -d= -f2 /opt/leo-backup/tag.env) lsd gdrive:LeoSmart-backups'`. Перевхід: `zsh deploy/backup/rclone-auth.zsh` на Mac (у звичайному терміналі; питає Client ID/secret з Bitwarden, відкриває браузер, пише новий `rclone.conf` на VPS з `.bak`). Потрібен rclone на Mac (`/usr/local/bin/rclone`, офіційний реліз) |
| «🚨 свіжого бекапу немає N год» | `journalctl -u leo-backup -n 50`; чи працює таймер (`list-timers`) |
| Лист від healthchecks «DOWN» без повідомлень у Telegram | Ймовірно, впав VPS або Docker — веб-консоль Aruba (`vps.md`) |
| Немає жодних повідомлень у Telegram | Токен бота відкликано? Тест: `ssh leo-vps 'docker run --rm --env-file /opt/leo-backup/.env leo-backup:$(cut -d= -f2 /opt/leo-backup/tag.env) test'` |

## Повністю вимкнути бекап (відкат R0.5)

```bash
ssh leo-vps 'systemctl disable --now leo-backup.timer leo-backup-check.timer && rm /etc/systemd/system/leo-backup*.service /etc/systemd/system/leo-backup*.timer && systemctl daemon-reload'
```
Далі за потреби: `rm -r /opt/leo-backup`, `docker image rm leo-backup:<sha>`; у базі — `drop role leo_backup` (новою міграцією); у Google — відкликати доступ rclone (myaccount.google.com → Безпека → Сторонні застосунки).
