# Відновлення бази Leo Smart з бекапу

Оновлено: 13.12.2026 (сесія R0.5). Секретів тут немає. Як влаштовано бекап — `backup.md`.

## Що потрібно мати

| Що | Де |
|---|---|
| Файл бекапу `leo-smart_YYYY-MM-DD_HHMM.dump.age` | Google Drive → `LeoSmart-backups` (та, що з `daily/ weekly/ monthly/`) |
| Приватний ключ age | На Mac: `~/.config/leo-smart/backup-identity.age` + пароль до нього (Bitwarden). Якщо Mac втрачено — сам ключ `AGE-SECRET-KEY-PQ-1…` з Bitwarden «Leo Smart — age backup key» або з паперової копії |
| `age` ≥ 1.3 (ключ постквантовий) | Mac: `/usr/local/bin/age` (офіційний реліз 1.4.0, github.com/FiloSottile/age). Homebrew на цьому Mac зламаний — ставити з релізу, звіривши SHA-256 |
| Docker | Docker Desktop на Mac |

Якщо Mac втрачено: на новому пристрої створити файл ключа з Bitwarden
(`umask 077; pbpaste > ~/key.txt`), а в командах нижче замість `backup-identity.age` вказати `~/key.txt`; після роботи — `rm ~/key.txt`.

## A. Тест відновлення (щомісяця, розд. 11) — у локальний Docker

1. Google Drive → `LeoSmart-backups/daily/` → найновіший файл → «Завантажити» (у `~/Downloads`). Попередження «не вдається перевірити на віруси» — нормально, файл зашифрований.
2. З кореня проєкту:
   ```bash
   ./deploy/backup/restore-test.sh
   ```
   Скрипт піднімає тимчасовий `postgres:17-alpine`, питає пароль до `backup-identity.age`, розшифровує **потоком** у `pg_restore` (розшифрований дамп на диск не пишеться), друкує кількість рядків `auth.users` / `auth.identities`, таблиць і загальний час.
3. Очікування: помилка лише `schema "public" already exists` (нешкідлива); кількості збігаються з робочою базою:
   ```bash
   npx supabase db query --remote --read-only "select (select count(*) from auth.users) users, (select count(*) from auth.identities) identities"
   ```
4. Прибрати: `docker rm -f leo-restore-test`; файл з `~/Downloads` видалити.
5. Записати результат (дата, файл, тривалість, що перевірено) у `docs/JOURNAL.md` і Notion «Журнали агентів».

### Журнал тестів

| Дата | Файл | Тривалість | Результат |
|---|---|---|---|
| 13.12.2026 | `leo-smart_2026-12-13_1926.dump.age` (260 KB) | **39 с** (з них pg_restore 31 с, включно з введенням пароля) | ✅ `auth.users` 1 / `auth.identities` 1 (тестовий вигаданий користувач, UUID збігся), `auth` 27 таблиць, `storage` 10, `public` — функції `health_check`, `rls_auto_enable`; 1 нешкідлива помилка. **Висновок п. 4 розд. 11: користувачі входу відновлюються з дампу** |

## B. Справжнє відновлення в новий проєкт Supabase (аварія)

> ⚠️ Цей шлях **ще не тестувався** повністю (R0 перевірив лише локальний Docker). Перший раз — спокійно, з запасом часу. Ціль RTO — 4 год.

1. **Вирішити:** відновлюємо в той самий проєкт (дані зіпсовано) чи в новий (проєкт втрачено). Перед будь-яким відновленням у живий проєкт — **ручний бекап** поточного стану (`backup.md`).
2. **Новий проєкт** (якщо потрібно): Supabase → New project, регіон **Central EU (Frankfurt)**, пароль бази — у Bitwarden. Налаштування як у `STATUS.md` (Data API, авто-RLS ✅, авто-GRANT ☐).
3. **Схема з Git:** `npx supabase link --project-ref <новий-ref>` → `npx supabase db push --remote`. Це створює наші таблиці, функції, ролі (`leo_backup`) і RLS-політики так само, як було.
4. **Розшифрувати** файл у тимчасову папку (тут без потоку, бо restore у кілька проходів; після роботи — видалити):
   ```bash
   umask 077; age -d -i ~/.config/leo-smart/backup-identity.age -o /tmp/leo.dump ~/Downloads/leo-smart_….dump.age
   ```
5. **Дані** — через Session pooler нового проєкту як `postgres` (рядок підключення: Supabase → Connect → Session pooler; пароль вводити на запит, не в команду):
   ```bash
   docker run --rm -it -v /tmp/leo.dump:/leo.dump:ro postgres:17-alpine pg_restore --data-only --no-owner --no-privileges --schema=public -d "postgresql://postgres.<ref>@aws-0-eu-central-1.pooler.supabase.com:5432/postgres" /leo.dump
   ```
   ```bash
   docker run --rm -it -v /tmp/leo.dump:/leo.dump:ro postgres:17-alpine pg_restore --data-only --no-owner --no-privileges --schema=auth --table=users --table=identities -d "postgresql://postgres.<ref>@aws-0-eu-central-1.pooler.supabase.com:5432/postgres" /leo.dump
   ```
   Якщо `auth.users` не вставляється (права/тригери Supabase) — створити двох користувачів заново (Authentication → Add user) **з тими самими UUID**, що в `profiles.id` (розд. 11 п. 4). UUID видно в локальному тесті (розділ A).
6. **Перевірити** кількість рядків ключових таблиць і останні записи (порівняти з локальним тестом того самого файлу).
7. **Переключити:** на VPS у `/opt/leo-smart/.env` — новий URL і ключі (`.env.bak-ДАТА` перед зміною; `NEXT_PUBLIC_*` вшиті в образ → перезібрати образ, `deploy.md`); у `/opt/leo-backup/.env` — `PGUSER=leo_backup.<новий-ref>` і новий пароль (процедура «Пароль leo_backup» нижче); n8n — якщо звертається до бази. Перезапустити контейнери, перевірити `/api/health`.
8. `rm /tmp/leo.dump`; ручний бекап нового проєкту; оновити `.env`-копії (`backup.md`); запис у `JOURNAL.md`.

## Пароль leo_backup (новий проєкт або заміна пароля)

Пароль генерується **на VPS** і в базу йде лише SCRAM-хеш (як `psql \password`):
1. На VPS — новий випадковий пароль у `/opt/leo-backup/.env` (`PGPASSWORD=`, `openssl rand -hex 32`; спершу `.env.bak-…`).
2–3. З Mac одним рухом (скрипт `deploy/backup/scram-from-env.sh` рахує на VPS SCRAM-SHA-256 з `PGPASSWORD` і друкує лише хеш; хеш одразу йде в базу, на екран не виводиться):
   ```bash
   V=$(ssh leo-vps 'bash -s' < deploy/backup/scram-from-env.sh) && npx supabase db query --remote "alter role leo_backup password '$V'" >/dev/null && echo OK; unset V
   ```

### Перевірити роль leo_backup

```bash
echo "select current_user, current_setting('default_transaction_read_only'), (select count(*) from auth.users);" | ssh leo-vps 'docker run --rm -i --env-file /opt/leo-backup/.env postgres:17-alpine psql -X -At'
```
Очікування: `leo_backup|on|<кількість>`.
