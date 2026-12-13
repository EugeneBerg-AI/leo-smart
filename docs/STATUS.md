# Leo Smart — поточний стан

Оновлено: 13.12.2026 (після сесії R0.5) · Поточний реліз: **R0 (підготовка)** · Діюча специфікація: v1.3.1

## Що вже готово

| Що | Стан |
|---|---|
| Домен | ✅ `leoluxe.pl` — OVH, на Євгена як приватну особу; DNS OVH (dns17 / ns17.ovh.net); власника підтверджено (NIS2) 09.12. DNS (R0.4): A `leoluxe.pl`, `www`, `app` → `80.211.213.92`, TTL 300; MX / SPF / TXT / `ftp` не змінювались |
| GitHub | ✅ приватний репозиторій `git@github.com:EugeneBerg-AI/leo-smart.git`, гілка `main`, код запушено (R0.1) |
| Git на Mac | ✅ user.name `EugeneBerg`, email — noreply-адреса GitHub, `init.defaultBranch main`. SSH-ключ `~/.ssh/id_ed25519` (з паролем, пароль у Keychain), доданий у GitHub; `~/.ssh/config` для github.com |
| Локальний проєкт | ✅ Next.js 16.5.1 (App Router, TS strict, Tailwind 4, ESLint, `src/`), next-intl 4.17.1 (pl / uk / ru, основна `pl`), заглушка головної, `@supabase/supabase-js` 2.120, `GET /api/health` з перевіркою бази (200 ok / 503 degraded). `npm run dev` → http://localhost:3000 |
| Supabase | ✅ організація `EugeneBerg` (план Free), проєкт `leo-smart`, ref `bazfhgibfhgkjqpdquaw`, регіон **Central EU (Frankfurt) / eu-central-1** (перевірено). Перший проєкт був у Ireland — видалено, створено заново 10.12. Налаштування: GitHub-інтеграція вимкнена, Data API ✅, авто-GRANT нових таблиць ☐, авто-RLS ✅. Ключі — нові publishable / secret (legacy anon/service_role не використовуємо). Значення — у `.env.local` (chmod 600) і менеджері паролів |
| Supabase CLI | ✅ 3.5.0 як devDependency (`npx supabase …`), нативний arm64. `login` (токен у Keychain), `init` (`supabase/config.jsonc`), `link` до `leo-smart`. Міграції застосовані (`db push --remote`): `20261210012409_health_check`, `20261210103158_backup_role` (R0.5). PostgreSQL сервера — **17.12** |
| Google Drive | ✅ папка `LeoSmart-backups` **створена rclone** (`daily/ weekly/ monthly/`); ручна однойменна порожня — можна видалити. Доступ rclone — власний OAuth-клієнт `rclone-vps` (Google Cloud, проєкт `leo-smart-backup`, **In production**, scope `drive.file`) |
| MacBook (macOS 26, Apple M1 arm64) | ✅ Node.js v24.20.0, npm 11.19.0, Git 2.43.0, Docker 29.7.2, Homebrew 6.0.22, VS Code, Claude Code 2.1.341 |
| VPS | ✅ Aruba Cloud `n8n-vps-01`, **Прага (CZ)**, Ubuntu 24.04, 2 vCPU / 3.8 GiB / 39 GB. Працює compose `/opt/n8n`: n8n (голосовий агент — workflow у n8n), postgres, gotenberg, **caddy (80/443)**. Вхід `ssh leo-vps` **лише за ключем** `~/.ssh/leo_vps_ed25519` (пароль ключа в Keychain); вхід за паролем вимкнено 10.12. Swap 2 GiB (R0.4). Деталі, аудит, відкат — `docs/runbooks/vps.md` |
| Деплой | ✅ **https://leoluxe.pl** і **https://app.leoluxe.pl** (Let's Encrypt), `www` → 301 на `leoluxe.pl`. Контейнер `leo-smart-app` (образ `leo-smart:8ce8582` (R0.5: + `public/backup-tool/privacy.html`), ~43 MiB RAM, ліміт 512m) у compose `/opt/leo-smart`, мережа `n8n_default`; блоки в наявному Caddyfile n8n (варіант A). `https://app.leoluxe.pl/api/health` → 200 `database: ok`. n8n і `/cf-media` працюють як раніше. Процедура й відкат — `docs/runbooks/deploy.md` |
| Бекап (R0.5) | ✅ Щодня **03:00 Europe/Warsaw**: systemd timer → `leo-backup:a342fa0` (pg_dump 17 роллю `leo_backup` → age → rclone → Google Drive), ротація 7/4/6, Telegram «✅/❌», healthchecks.io (36 год), перевірка свіжості кожні 6 год. **Перший тест відновлення 13.12 — 39 с**, `auth.users`/`identities` відновлюються. Деталі — `docs/runbooks/backup.md`, `restore.md` |
| Telegram-бот | ✅ бот Leo Smart (створив Євген); токен і chat_id Євгена — `/opt/leo-backup/.env` + Bitwarden. Ірина ще не натискала Start (потрібно в R1) |
| Менеджер паролів | ✅ **Bitwarden**: age-ключ (+ пароль до `backup-identity.age`), Google OAuth rclone, healthchecks ping URL, Telegram токен, зашифровані `.env` VPS. Офлайн-копія age-ключа — папір |
| Mac: нові інструменти | `age` 1.4.0 і `rclone` 1.76.1 — офіційні релізи (SHA-256 звірено) у `/usr/local/bin` (Homebrew зламаний). Зашифрований ключ `~/.config/leo-smart/backup-identity.age`, копії `.env` — `~/.config/leo-smart/env-backups/` |
| Ще не зроблено | акаунт Meta for Developers + заявка на верифікацію · baseline |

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

## Технічні нотатки (R0.5)

- **Рішення:** rclone + `drive.file` (не повний доступ, не сервісний акаунт — у Gmail-Drive сервісні акаунти не мають квоти); systemd timer + разовий контейнер (не cron і не пакети на хості); тривога — перевірка на VPS + healthchecks.io; Bitwarden.
- **Спільний OAuth-клієнт rclone** відмовив (`403 rate_limit_exceeded`) → власний клієнт Google. Для **In production** Google вимагає homepage і privacy URL → сторінка `https://leoluxe.pl/backup-tool/privacy.html` (noindex). Статус **Testing = токен живе 7 днів** — не повертати.
- `rclone authorize` 1.76 з base64-налаштуваннями повертає токен **base64-блоком** (`{"token":"…"}`), а не JSON — враховано в `deploy/backup/rclone-auth.zsh`. Base64 для налаштувань — стандартний алфавіт без `=`.
- **age 1.4 за замовчуванням — постквантовий ключ** (`age1pq…`, ML-KEM-768 + X25519, публічний ключ ~2000 символів). Розшифрування потребує age ≥ 1.3.
- VPS без IPv6 → до бази лише **Session pooler** `aws-0-eu-central-1.pooler.supabase.com:5432`, користувач `leo_backup.<ref>`.
- Пароль `leo_backup` — у базу лише **SCRAM-хеш** (`deploy/backup/scram-from-env.sh`), відкритий пароль не виходить з VPS.
- `supabase db query --remote` в агентному режимі вимагає `--read-only` (читання) або `--yes` (зміни, лише після «так»).
- Секрети вводити через `read -rs` у **вкладці терміналу**; `!`-команди в полі чату не мають TTY (`read` одразу отримує кінець вводу).
- Тестовий користувач `backup-test@example.invalid` (вигаданий, UUID `eaa49387-…3564`, без відомого пароля) — для тестів відновлення; видалити або лишити до R1 (рішення Євгена).
- Дамп: схеми `public`, `auth`, `storage` (`-Fc`), ~256 KB зашифровано; бекап ~15–25 с.

## Релізи

| № | Реліз | Статус |
|---|---|---|
| R0 | Підготовка | ⏳ в роботі (R0.1 ✅, R0.2 ✅, R0.3 ✅, R0.4 ✅, R0.5 ✅) |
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
| R0.5 | Бекап і відновлення за розд. 11 v1.3.1 + Telegram-бот (сповіщення Євгену) | Нічний бекап, перший тест відновлення, runbook | ✅ 13.12 |
| R0.6 | Meta (верифікація бізнесу, застосунок) + baseline з Google Таблиць голосового агента | Заявку подано, baseline записано | наступна |

## Відкриті питання

1. Юридичні питання RODO (розд. 7.5 v1.3.1) — до публічного запуску форми в R1.
2. Звірити довідник Leo Luxe з прайсом.
3. Leo Smart чи Smart Leo — разом із логотипом.
4. Документи бази знань по послугах — до R3.
5. 4–6 фото загоєних результатів / до-після.
6. ~~Менеджер паролів~~ — Bitwarden (R0.5). Перевірити, що ключі Supabase (R0.2) і пароль root VPS теж там.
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
17. **Експорт n8n щотижня** (розд. 11: workflow через CLI + `N8N_ENCRYPTION_KEY` у Bitwarden) — не зроблено в R0.5 (n8n не чіпаємо); окреме рішення Євгена.
18. **Щомісячний тест відновлення** — наступний ~13.01.2027 (`restore.md`, розділ A); нагадування поставити в календар.
19. **Аварійне відновлення в новий проєкт Supabase** (`restore.md`, розділ B) ще не тестувалось — зробити один раз до запуску R1 з реальними даними.
20. Ручна порожня папка `LeoSmart-backups` у Drive — видалити (rclone створив свою).
21. Тестовий користувач `backup-test@example.invalid` — лишити до R1 чи видалити.
22. Чистка старих образів `leo-smart` на VPS (`b81f547` лишити як відкат до наступного деплою).

## Стартовий промпт наступної сесії

```
Сесія R0.6 проєкту Leo Smart.
Прочитай CLAUDE.md, docs/STATUS.md, розділи 1, 8 і 9 у docs/spec/02-changes-v1.3.1.md і відповідні місця docs/spec/00-spec-v1.2.md про Meta (Instagram/Messenger) і метрики.
Мета сесії: (1) Meta for Developers — акаунт, бізнес-портфоліо, заявка на верифікацію бізнесу і створення застосунку для майбутнього бота Messenger/Instagram (R4); (2) baseline — зняти поточні цифри з Google Таблиць голосового агента (лише агреговані показники, без імен і телефонів клієнток).
Факти з R0.5: нічний бекап працює (03:00 Europe/Warsaw, systemd timer → контейнер leo-backup → Google Drive, Telegram + healthchecks.io), перший тест відновлення — 39 с; менеджер паролів — Bitwarden; Telegram-бот Leo Smart створено (токен лише в /opt/leo-backup/.env і Bitwarden); сайт має публічну сторінку https://leoluxe.pl/backup-tool/privacy.html (для Google OAuth).
1) Meta: перевір в актуальній документації Meta вимоги до верифікації бізнесу (документи, домен leoluxe.pl, політика конфіденційності) — не вгадуй. Поясни, що потрібно від Євгена й Ірини, і що можна зробити зараз, а що — лише після юридичних питань RODO (розд. 7.5).
2) Якщо Meta вимагає політику конфіденційності/умови на сайті — запропонуй, але без «так» не публікуй (тексти для клієнток — R1/R3).
3) Baseline: які метрики (розд. 8) і з яких аркушів; запит лише на читання; результат — у docs (агреговано).
4) n8n і голосовий агент НЕ чіпати; Google Таблиці — лише читання.
Будь-які зміни в акаунтах (Meta, Google, OVH/DNS) — лише після мого явного «так».
Працюємо по одному кроку: пояснення → команда/дія → я підтверджую → перевірка.
В кінці — онови docs/STATUS.md, docs/JOURNAL.md і дай стартовий промпт для наступної сесії (R1.0 або завершення R0).
```
