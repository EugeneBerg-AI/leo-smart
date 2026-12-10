# Leo Smart — поточний стан

Оновлено: 10.12.2026 (після сесії R0.4) · Поточний реліз: **R0 (підготовка)** · Діюча специфікація: v1.3.1

## Що вже готово

| Що | Стан |
|---|---|
| Домен | ✅ `leoluxe.pl` — OVH, на Євгена як приватну особу; DNS OVH (dns17 / ns17.ovh.net); власника підтверджено (NIS2) 09.12. DNS (R0.4): A `leoluxe.pl`, `www`, `app` → `80.211.213.92`, TTL 300; MX / SPF / TXT / `ftp` не змінювались |
| GitHub | ✅ приватний репозиторій `git@github.com:EugeneBerg-AI/leo-smart.git`, гілка `main`, код запушено (R0.1) |
| Git на Mac | ✅ user.name `EugeneBerg`, email — noreply-адреса GitHub, `init.defaultBranch main`. SSH-ключ `~/.ssh/id_ed25519` (з паролем, пароль у Keychain), доданий у GitHub; `~/.ssh/config` для github.com |
| Локальний проєкт | ✅ Next.js 16.5.1 (App Router, TS strict, Tailwind 4, ESLint, `src/`), next-intl 4.17.1 (pl / uk / ru, основна `pl`), заглушка головної, `@supabase/supabase-js` 2.120, `GET /api/health` з перевіркою бази (200 ok / 503 degraded). `npm run dev` → http://localhost:3000 |
| Supabase | ✅ організація `EugeneBerg` (план Free), проєкт `leo-smart`, ref `bazfhgibfhgkjqpdquaw`, регіон **Central EU (Frankfurt) / eu-central-1** (перевірено). Перший проєкт був у Ireland — видалено, створено заново 10.12. Налаштування: GitHub-інтеграція вимкнена, Data API ✅, авто-GRANT нових таблиць ☐, авто-RLS ✅. Ключі — нові publishable / secret (legacy anon/service_role не використовуємо). Значення — у `.env.local` (chmod 600) і менеджері паролів |
| Supabase CLI | ✅ 3.5.0 як devDependency (`npx supabase …`), нативний arm64. `login` (токен у Keychain), `init` (`supabase/config.jsonc`), `link` до `leo-smart`. Міграція `20261210012409_health_check` застосована (`db push --remote`) |
| Google Drive | ✅ папка `LeoSmart-backups` (акаунт Євгена) |
| MacBook (macOS 26, Apple M1 arm64) | ✅ Node.js v24.20.0, npm 11.19.0, Git 2.43.0, Docker 29.7.2, Homebrew 6.0.22, VS Code, Claude Code 2.1.341 |
| VPS | ✅ Aruba Cloud `n8n-vps-01`, **Прага (CZ)**, Ubuntu 24.04, 2 vCPU / 3.8 GiB / 39 GB. Працює compose `/opt/n8n`: n8n (голосовий агент — workflow у n8n), postgres, gotenberg, **caddy (80/443)**. Вхід `ssh leo-vps` **лише за ключем** `~/.ssh/leo_vps_ed25519` (пароль ключа в Keychain); вхід за паролем вимкнено 10.12. Swap 2 GiB (R0.4). Деталі, аудит, відкат — `docs/runbooks/vps.md` |
| Деплой | ✅ **https://leoluxe.pl** і **https://app.leoluxe.pl** (Let's Encrypt), `www` → 301 на `leoluxe.pl`. Контейнер `leo-smart-app` (образ `leo-smart:b81f547`, ~43 MiB RAM, ліміт 512m) у compose `/opt/leo-smart`, мережа `n8n_default`; блоки в наявному Caddyfile n8n (варіант A). `https://app.leoluxe.pl/api/health` → 200 `database: ok`. n8n і `/cf-media` працюють як раніше. Процедура й відкат — `docs/runbooks/deploy.md` |
| Ще не зроблено | Telegram-бот Leo Smart (@BotFather; «/start» від Євгена й Ірини) · акаунт Meta for Developers + заявка на верифікацію · менеджер паролів (уточнити, чи є) |

Секрети (паролі, ключі, токени) — лише в менеджері паролів Євгена й у `.env`. Ніколи в чаті, Git чи цих файлах.

## Технічні нотатки (R0.1)

- **Next 16:** колишній `middleware.ts` тепер `src/proxy.ts`. Увімкнено `cacheComponents` (стандарт шаблону 16.5) — тому в маршрутах **не** можна `export const dynamic`; динамічність — через `await connection()` (див. `/api/health`).
- **next-intl:** мова береться через `next/root-params` у `src/i18n/request.ts`; кореневий макет — `src/app/[locale]/layout.tsx` (окремого `src/app/layout.tsx` немає й не потрібно). `setRequestLocale` не використовуємо (застарілий підхід).
- **AGENTS.md** створює й підтримує сам `next dev` (підказка агентам читати документацію в `node_modules/next/dist/docs/`). Комітимо як є, не редагуємо.
- **git push** з Claude Code заблокований автоматичним режимом — push робить Євген сам у терміналі (`git push`).
- npm 11 пропустив install-скрипт `@swc/core` (залежність інструмента витягування текстів next-intl); збірка й dev не залежать від нього.

## Технічні нотатки (R0.2)

- **Змінні:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (браузер), `SUPABASE_SECRET_KEY` (лише сервер, обходить RLS, без префікса `NEXT_PUBLIC_`). Legacy-ключі Supabase прибирає на початку 2027.
- **CLI 3.x:** команди до хмари — **завжди з `--remote`** (`db push --remote`, `migration list --remote`); без нього CLI цілиться в локальний Docker-стек. Пароль бази для `link`/`db push` не знадобився (тимчасова login-роль через токен).
- **Health check:** `public.health_check()` (повертає `now()`, `security invoker`, `search_path=''`), `EXECUTE` лише `service_role` — перевірено: secret key → 200, publishable key → 401 `permission denied`. Таймаут 3 с. Деталі помилки — лише в серверному лозі.
- **Серверний клієнт:** `src/lib/supabase/admin.ts` (`import "server-only"` — пакет у Next 16 ставити не треба). `@supabase/ssr` (сесії користувачів, cookies, `proxy.ts`) — у R1.
- **Права в міграціях:** оскільки авто-GRANT вимкнено, кожна нова таблиця/функція потребує явних `GRANT` у міграції (і `ENABLE ROW LEVEL SECURITY`).
- **Homebrew на Mac — Intel-версія в `/usr/local`** (через Rosetta), хоча Mac — M1. Homebrew 6 її не підтримує; встановлення `supabase/tap` впало. Тому CLI — через npm. Переїзд на нативний `/opt/homebrew` — окреме завдання (не R0).
- **Терміналь:** кнопка Run на старих блоках у чаті повторює старі команди — виконувати лише останній блок.

## Технічні нотатки (R0.3)

- Повний знімок аудиту, ризики й відкат SSH — у `docs/runbooks/vps.md`.
- **Caddy вже є** в compose n8n і тримає 80/443 → другий Caddy не ставимо; у R0.4 обрати: блоки в наявному `/opt/n8n/caddy/Caddyfile` чи винести Caddy в окремий спільний compose. Порядок змін: `.bak` → `caddy validate` → `caddy reload`.
- Next.js-контейнер вміщується (~2 GiB RAM запасу), але: **не збирати на VPS**, образ `linux/amd64` (Mac — arm64), `mem_limit` ~512m, swap 512 MiB → ~2 GiB.
- SSH: налаштування у `/etc/ssh/sshd_config.d/00-leo-hardening.conf`; копія `sshd_config.bak-2026-12-10`. Ubuntu 24.04 — `ssh.socket`, застосування `sshd -t && systemctl reload ssh`.
- Аварійний доступ — веб-консоль Aruba (пароль root — у менеджері паролів).
- Затримка VPS → Supabase Frankfurt: TCP ~25 мс, повний HTTPS-запит ~105 мс.
- Пароль ключа вводити з **англійською розкладкою** (перша спроба в R0.3 не пройшла саме через це).

## Технічні нотатки (R0.4)

- **Рішення Caddy — варіант A:** блоки `leoluxe.pl, app.leoluxe.pl` і `www.leoluxe.pl` дописані в `/opt/n8n/caddy/Caddyfile` (reload без перезапуску контейнера). Копія — `deploy/caddy/Caddyfile` (джерело правди). Бекап — `Caddyfile.bak-2026-12-10`.
- **Caddyfile змонтований як окремий файл** → писати лише `cat > Caddyfile` (той самий inode), не `sed -i`. Порядок: `.bak` → `cat >` → перевірка, що контейнер бачить нову версію → `validate` (з авто-відкатом) → `reload`.
- **Образ:** `Dockerfile` (deps → builder → runner, `node:24-alpine`, USER node, HEALTHCHECK `/api/health`), `output: "standalone"`. Розмір 74 MB стиснуто / 294 MB на диску.
- **`NEXT_PUBLIC_*` вшиваються під час `next build`** → передаються як build-аргументи з `.env.local` (`deploy/build.sh`). `SUPABASE_SECRET_KEY` — лише під час запуску з `/opt/leo-smart/.env` (перевірено: в образі його немає). Зміна URL/publishable key ⇒ перезібрати образ.
- **Доставка:** `docker save | gzip | ssh leo-vps 'gunzip | docker load'` (без registry і токенів на VPS). Тег = git-sha; `APP_TAG` у `.env` на сервері.
- `npm ci --ignore-scripts` у Docker (не тягнемо бінарник Supabase CLI). Збірка amd64 на M1 через емуляцію — ~20 с `next build`.
- Порожня папка `public/` (з `.gitkeep`) — потрібна Dockerfile; у R1 туди підуть іконки PWA.
- Попередження Caddy `input is not formatted` — лише відступи, не помилка.
- `.dockerignore` виключає `deploy/`, `docs/`, `supabase/`, `.env*`.

## Релізи

| № | Реліз | Статус |
|---|---|---|
| R0 | Підготовка | ⏳ в роботі (R0.1 ✅, R0.2 ✅, R0.3 ✅, R0.4 ✅) |
| R1 | CRM Lite + форма + Telegram-посилання | — |
| R2 | «Написати сьогодні» | — |
| R3 | AI-чат + мінімальний лендинг | — |
| R4 | Instagram і Messenger | — |
| R5 | База → Google-календар «Робочий» | — |
| R6 | Голос | — |
| R7 | Цифри й кейс | — |

## План R0 (сесії)

| # | Сесія | Результат | Стан |
|---|---|---|---|
| R0.1 | Репозиторій і локальний проєкт: git, SSH-ключ, Next.js + TS + Tailwind + next-intl, `.gitignore`, `.env.example`, `/api/health`, коміт і push | Проєкт запускається локально, код у GitHub | ✅ 10.12 |
| R0.2 | Supabase: підключення, перша міграція (`health_check`), health check з перевіркою бази | `/api/health` → OK із Supabase | ✅ 10.12 |
| R0.3 | VPS: аудит ресурсів і того, що запущено; безпечний SSH (ключ, без пароля) без шкоди для n8n | Висновок про ресурси; вхід за ключем | ✅ 10.12 |
| R0.4 | Деплой: Dockerfile, docker-compose, Caddy, DNS `leoluxe.pl` / `app.leoluxe.pl`, HTTPS | Сайт відкривається на домені через HTTPS | ✅ 10.12 |
| R0.5 | Бекап і відновлення за розд. 11 v1.3.1 + Telegram-бот (сповіщення Євгену) | Нічний бекап, перший тест відновлення, runbook | наступна |
| R0.6 | Meta (верифікація бізнесу, застосунок) + baseline з Google Таблиць голосового агента | Заявку подано, baseline записано | — |

## Відкриті питання

1. Юридичні питання RODO (розд. 7.5 v1.3.1) — до публічного запуску форми в R1.
2. Звірити довідник Leo Luxe з прайсом.
3. Leo Smart чи Smart Leo — разом із логотипом.
4. Документи бази знань по послугах — до R3.
5. 4–6 фото загоєних результатів / до-після.
6. Менеджер паролів: чи є, який — ключі Supabase (R0.2) вже в ньому мають бути; потрібен і для R0.5 (ключ `age`).
7. Homebrew на Mac — Intel-версія (`/usr/local`) на M1: перевстановити нативний у `/opt/homebrew` (окреме завдання, не блокує R0).
8. Зайві токени Supabase CLI після кількох `login` — прибрати в Supabase → Account → Access Tokens (лишити `…_1796865450`).
9. ESLint 10 vs плагіни `eslint-config-next` 16.5.1 (peer ^9) — попередження npm; лінтер працює, стежити за оновленням.
10. **VPS: перезавантаження** (libc6, dbus, ядро 6.8.0-155) + 168 оновлень — призначити нічне вікно (n8n простоює ~1–2 хв); не в R0.4 автоматично, лише з «так».
11. **n8n `:latest`** — закріпити конкретну версію (окреме рішення Євгена, бо стосується робочого n8n).
12. ~~Caddy для R0.4~~ — вирішено: варіант A (блоки в наявному Caddyfile).
13. **Ізоляція мереж:** `leo-smart-app` у мережі `n8n_default` «бачить» postgres n8n (захищений паролем). Окрема мережа `edge` + Caddy в окремому compose (варіант B) — **разом із reboot VPS у нічному вікні** (п. 10), з «так».
14. Окремий `SUPABASE_SECRET_KEY` для VPS (зараз той самий, що в `.env.local`) — щоб можна було відкликати незалежно. Зміна в акаунті Supabase — за рішенням Євгена.
15. TTL DNS 300 → 3600, коли налаштування стабілізуються (необов'язково).
16. Скрипт деплою одним рухом (`deploy/ship.sh`) і чистка старих образів на VPS — коли деплоїв стане більше (зараз — ручні кроки з `deploy.md`).

## Стартовий промпт наступної сесії

```
Сесія R0.5 проєкту Leo Smart.
Прочитай CLAUDE.md, docs/STATUS.md, docs/runbooks/vps.md, docs/runbooks/deploy.md і розділ 11 у docs/spec/02-changes-v1.3.1.md.
Мета сесії: нічний бекап бази Supabase за розд. 11 (pg_dump → age → Google Drive LeoSmart-backups), перший тест відновлення, Telegram-бот для сповіщень Євгену «бекап ОК / помилка», runbook docs/runbooks/restore.md.
Факти з R0.4: застосунок працює на https://app.leoluxe.pl (контейнер leo-smart-app, compose /opt/leo-smart, .env там же, chmod 600); Caddy — блоки в /opt/n8n/caddy/Caddyfile; swap 2 GiB; RAM запас ~2 GiB; n8n і голосовий агент НЕ чіпати; вхід `ssh leo-vps` лише за ключем.
1) Telegram-бот Leo Smart (@BotFather) — Євген створює сам; токен і chat_id лише в .env на VPS (без вставки в чат).
2) Окрема роль Postgres лише для читання для pg_dump (SQL-міграція з поясненням) — пароль у .env, не в Git.
3) age: пара ключів на Mac; на VPS — ЛИШЕ публічний ключ; приватний — менеджер паролів + офлайн-копія.
4) Вивантаження в Google Drive (rclone чи інший спосіб — порівняй і порадь, я вирішую); ротація 7 щоденних / 4 щотижневі / 6 щомісячних.
5) Розклад 03:00 Europe/Warsaw (cron на VPS чи окремий контейнер — порадь); тривога, якщо свіжого бекапу > 36 год.
6) Перший тест відновлення: розшифрувати → pg_restore у локальний PostgreSQL у Docker на Mac → перевірити auth.users / auth.identities і кількість рядків; час відновлення записати.
7) Зашифрована age-копія /opt/leo-smart/.env — для менеджера паролів.
Будь-які зміни на VPS і в акаунтах — лише після мого явного «так», з копією конфігів і планом відкату.
Працюємо по одному кроку: пояснення → команда → я підтверджую → перевірка.
В кінці — онови docs/STATUS.md, docs/JOURNAL.md, docs/runbooks/ і дай стартовий промпт для R0.6.
```
