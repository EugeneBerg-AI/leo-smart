# Leo Smart — поточний стан

Оновлено: 16.12.2026 (після сесії R1.5b) · Поточний реліз: **R1 — R1.0 ✅, R1.1 ✅ (крім входу Ірини з її iPhone), R1.2 ✅, R1.3 ✅, R1.4 ✅, R1.5a ✅, R1.5b ✅ (форма + Telegram на проді), далі R1.6 (приймання R1)** · Діюча специфікація: v1.3.1

## Що вже готово

| Що | Стан |
|---|---|
| Домен | ✅ `leoluxe.pl` — OVH, на Євгена як приватну особу; DNS OVH (dns17 / ns17.ovh.net); власника підтверджено (NIS2) 09.12. DNS (R0.4): A `leoluxe.pl`, `www`, `app` → `80.211.213.92`, TTL 300; MX / SPF / TXT / `ftp` не змінювались |
| GitHub | ✅ приватний репозиторій `git@github.com:EugeneBerg-AI/leo-smart.git`, гілка `main`, код запушено (R0.1) |
| Git на Mac | ✅ user.name `EugeneBerg`, email — noreply-адреса GitHub, `init.defaultBranch main`. SSH-ключ `~/.ssh/id_ed25519` (з паролем, пароль у Keychain), доданий у GitHub; `~/.ssh/config` для github.com |
| Локальний проєкт | ✅ Next.js 16.5.1 (App Router, TS strict, Tailwind 4, ESLint, `src/`), next-intl 4.17.1 (pl / uk / ru, основна `pl`), заглушка головної, `@supabase/supabase-js` 2.120, `GET /api/health` з перевіркою бази (200 ok / 503 degraded). `npm run dev` → http://localhost:3000 |
| Supabase | ✅ організація `EugeneBerg` (план Free), проєкт `leo-smart`, ref `bazfhgibfhgkjqpdquaw`, регіон **Central EU (Frankfurt) / eu-central-1** (перевірено). Перший проєкт був у Ireland — видалено, створено заново 10.12. Налаштування: GitHub-інтеграція вимкнена, Data API ✅, авто-GRANT нових таблиць ☐, авто-RLS ✅. Ключі — нові publishable / secret (legacy anon/service_role не використовуємо). Значення — у `.env.local` (chmod 600) і менеджері паролів |
| Supabase CLI | ✅ 3.5.0 як devDependency (`npx supabase …`), нативний arm64. `login` (токен у Keychain), `init` (`supabase/config.jsonc`), `link` до `leo-smart`. Міграції застосовані (`db push --remote`): `20261210012409_health_check`, `20261210103158_backup_role` (R0.5), `20261214193630_r1_schema` (R1.0, 8 таблиць), `20261214195709_services_code` (R1.1), `20261214202420_r1_2_clients_rpc`, `20261215175048_r1_2_inquiry_rpc` (R1.2), `20261215193931_r1_3_appointments_rpc` (R1.3), `20261215200855_r1_4_today_rpc` (R1.4), `20261215203400_r1_5_submit_inquiry` (R1.5a). PostgreSQL сервера — **17.12** |
| Supabase Auth (R1.1) | ✅ Вхід email + пароль. **Реєстрацію вимкнено** (перевірено: `signup_disabled`). Користувачі: Ірина (`profiles.role = owner`) і Євген (`admin`); паролі — лише Bitwarden. `backup-test@example.invalid` — без профілю (доступу до даних немає), лишається для тестів відновлення |
| Довідник `services` (R1.1) | ✅ 14 послуг Leo Luxe з таблиці голосового агента (коди як в агенті: `brows_primary` …), `supabase/seed/services.sql`, ідемпотентно |
| Google Drive | ✅ папка `LeoSmart-backups` **створена rclone** (`daily/ weekly/ monthly/`); ручна однойменна порожня — можна видалити. Доступ rclone — власний OAuth-клієнт `rclone-vps` (Google Cloud, проєкт `leo-smart-backup`, **In production**, scope `drive.file`) |
| MacBook (macOS 26, Apple M1 arm64) | ✅ Node.js v24.20.0, npm 11.19.0, Git 2.43.0, Docker 29.7.2, Homebrew 6.0.22, VS Code, Claude Code 2.1.341 |
| VPS | ✅ Aruba Cloud `n8n-vps-01`, **Прага (CZ)**, Ubuntu 24.04, 2 vCPU / 3.8 GiB / 39 GB. Працює compose `/opt/n8n`: n8n (голосовий агент — workflow у n8n), postgres, gotenberg, **caddy (80/443)**. Вхід `ssh leo-vps` **лише за ключем** `~/.ssh/leo_vps_ed25519` (пароль ключа в Keychain); вхід за паролем вимкнено 10.12. Swap 2 GiB (R0.4). Деталі, аудит, відкат — `docs/runbooks/vps.md` |
| Деплой | ✅ **https://leoluxe.pl** (форма `/<мова>/zapis` і політика `/<мова>/privacy`) і **https://app.leoluxe.pl** (застосунок) (Let's Encrypt), `www` → 301 на `leoluxe.pl`. Контейнер `leo-smart-app` (образ **`leo-smart:31498c7`** (R1.5b: форма + Telegram); відкат — `455c0f0`, далі `fe23db8`; ліміт 512m) у compose `/opt/leo-smart`, мережа `n8n_default`; блоки в наявному Caddyfile n8n (варіант A). `https://app.leoluxe.pl/api/health` → 200 `database: ok`. n8n і `/cf-media` працюють як раніше. Процедура й відкат — `docs/runbooks/deploy.md` |
| Бекап (R0.5) | ✅ Щодня **03:00 Europe/Warsaw**: systemd timer → `leo-backup:a342fa0` (pg_dump 17 роллю `leo_backup` → age → rclone → Google Drive), ротація 7/4/6, Telegram «✅/❌», healthchecks.io (36 год), перевірка свіжості кожні 6 год. **Перший тест відновлення 13.12 — 39 с**, `auth.users`/`identities` відновлюються. Деталі — `docs/runbooks/backup.md`, `restore.md` |
| Telegram-бот | ✅ бот Leo Smart (створив Євген); токен і chat_id Євгена — `/opt/leo-backup/.env`, `/opt/leo-smart/.env` (R1.5b, заявки з сайту) + Bitwarden. Ірина ще не натискала Start (потрібно до запуску форми для неї) |
| Менеджер паролів | ✅ **Bitwarden**: age-ключ (+ пароль до `backup-identity.age`), Google OAuth rclone, healthchecks ping URL, Telegram токен, зашифровані `.env` VPS. Офлайн-копія age-ключа — папір |
| Mac: нові інструменти | `age` 1.4.0 і `rclone` 1.76.1 — офіційні релізи (SHA-256 звірено) у `/usr/local/bin` (Homebrew зламаний). Зашифрований ключ `~/.config/leo-smart/backup-identity.age`, копії `.env` — `~/.config/leo-smart/env-backups/` |
| Meta (R0.6) | ⏳ **Бізнес-портфоліо ProMarketing** (ID `1330797401644446`, створене Євгеном 2024) — власник сторінки Facebook «Iryna Protkina – Permanent makeup» і Instagram `@iryna_protkina_pm`; адміни — Ірина й Євген (повний доступ). «Сведения о компании» заповнено за CEIDG (JDG Ірини «Leo Luxe Iryna Protkina», адреса stałe miejsce, телефон — Євгена, сайт leoluxe.pl). Майстер верифікації: Meta **знайшла фірму в реєстрі** (NIP/REGON збіглися); **лишився крок «Подтверждение личности» — паспорт Ірини з її власного акаунта** (інструкцію їй надіслано). Застосунок Meta for Developers — **не створено, перенесено в R4** |
| Baseline (R0.6) | ✅ `docs/baseline-r0.md` — агрегати з «Leo Luxe Assistant» за 17.11–14.12.2026: 16 клієнток (94 % — сторінка Facebook), 27 записів, середній чек «прийшла» **456 zł**, follow-up 2/16, 18 % нерозпізнаних голосових карток |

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

## Технічні нотатки (R0.6)

- **Документація Meta (перевірено 13.12):** щоб бот отримував і відповідав на повідомлення клієнток (без ролі в застосунку), потрібен **Advanced Access** → **App Review** → **верифікація бізнесу**; Standard Access — лише люди з роллю (адмін/розробник/тестувальник). Instagram webhooks — застосунок має бути **Live**. Для App Review: privacy policy URL, іконка 1024, категорія, бізнес-email, інструкції для рецензентів, **відео з робочим ботом**, ≥ 1 успішний виклик API. Для нових Instagram-інтеграцій Meta радить Unified Login (потрібне бізнес-портфоліо, сторінка FB — ні).
- **Уточнення DoD R0 (рішення 13.12):** у R0 — підготовка портфоліо й верифікація; **App Review неможливий до R4** (потрібен робочий бот і політика конфіденційності для клієнток, розд. 7.5). Створення застосунку теж у R4 (use cases після створення не прибрати).
- **Верифікація:** документи — витяг CEIDG (польська підтримується) або реєстр (Meta знайшла фірму сама). Спосіб підтвердження зв'язку для JDG у майстрі — **лише документ особи**; SMS-коду не було. Тому крок робить **Ірина зі свого акаунта** (паспорт/karta pobytu на ім'я з CEIDG). Claude документи особи не завантажує.
- Одна людина може створити ≤ 2 портфоліо (у Євгена 3 — ліміт вичерпано); видаляти Choice31 не стали (ризик втрати рекламного акаунта).
- Після верифікації об'єкти ProMarketing (зокрема Creative Forge) формально — бізнес Ірини; за потреби Creative Forge можна перенести.
- Двофакторна автентифікація для портфоліо — «Никто»; рекомендовано ввімкнути для адмінів (окремо, з «так»).
- **Baseline:** експорт xlsx через Drive (лише читання) → `zipfile` + `xml` (без нових пакетів) → лише агрегати → копію видалено. Скрипт не в репо (одноразовий). Таблиця фіксує лише продиктоване Іриною — конверсію «звернення → запис» порахувати неможливо; `channel`/`language`/`lost_reason` порожні; 6/15 минулих візитів без статусу.
- Claude in Chrome під час baseline відключився — обійдено експортом через Google Drive.

## Технічні нотатки (R1.0)

- **Схема R1** — `supabase/migrations/20261214193630_r1_schema.sql` (кожне поле прокоментоване у файлі). 8 таблиць, 16 enum-ів, схема `private` (не в Data API) для `is_staff()` і тригерів.
- **Доступ:** `private.is_staff()` = є рядок у `profiles` для `auth.uid()` (SECURITY DEFINER). Політики однакові для owner/admin; які дії дозволені — визначають GRANT-и: `appointments`/`consents`/`services` — без DELETE (скасування / відкликання / `active=false`), `appointment_changes` — лише SELECT (пише тригер), `profiles` — UPDATE лише `display_name`. `anon` — нічого. Клієнтка видаляється повністю каскадом (RODO).
- **Перетин:** `appointments_no_overlap` — `EXCLUDE USING gist (tstzrange(starts_at, ends_at, '[)') WITH &&) WHERE status='scheduled'` (без `btree_gist`). Суміжні записи сумісні; скасовані/завершені/неявки час не блокують. Робочі години база не примушує.
- **Історія:** тригер `log_appointment_change` пише `created` / `rescheduled` / `status_changed`. Причину й тип виконавця RPC передає в межах транзакції: `set_config('leo.change_reason', …, true)`, `set_config('leo.actor_type', 'ai', true)`. Без причини при скасуванні береться `cancellation_reason`.
- **`clients.last_activity_at`** оновлює тригер при зміні звернень/записів; `clients.updated_at` — лише при зміні полів, які редагує людина.
- **Час:** `timestamptz` (UTC у базі), Europe/Warsaw — при показі й у запитах «на день»: `(starts_at at time zone 'Europe/Warsaw')::date`. Часовий пояс бази не змінювали.
- **Понад специфікацію:** `inquiry_source` + `facebook_page`, `other`; `lost_reason` — enum (кнопки); `inquiries.next_action_note`, `message`, `idempotency_key`; `appointments.duration_min` — обчислювана колонка; `calendar_*` — text, порожні до R5.
- **Перевірка:** перед push — тимчасовий `postgres:17-alpine` із заглушками `auth` (13 тестів, вигадані дані); після push — RLS на 8 таблицях, права через `has_table_privilege`, REST з publishable key → 401 на таблиці, `rpc/is_staff` → 404, `/api/health` → ok.
- `information_schema.role_table_grants` у `db query --remote` не показує права (тимчасова login-роль) — перевіряти через `has_table_privilege`.
- Docker Desktop на Mac за замовчуванням вимкнений — `open -a Docker`.
- Supabase CLI 3.6.0 доступний (у нас 3.5.0) — оновити окремо, не терміново.

## Технічні нотатки (R1.1)

- **Вхід:** email + пароль (`signInWithPassword` у Server Action `src/lib/auth-actions.ts`). OTP/magic link відкладено: вбудована пошта Supabase — 2 листи/год і лише адреси команди, потрібен свій SMTP. На Free сесія безстрокова (time-box / inactivity — лише Pro).
- **Три рубежі доступу:** (1) `src/proxy.ts` — `refreshSession()` (`src/lib/supabase/proxy.ts`, `getClaims()`), без входу — редирект на `/<мова>/login`; публічні шляхи — масив `PUBLIC_PATHS`; (2) `getStaff()` у `src/lib/auth.ts` — `getClaims()` + рядок у `profiles`, без профілю → `/no-access`; (3) RLS.
- **Proxy + next-intl:** спершу Supabase (нові cookies пишуться в `request.cookies`, щоб їх бачили сторінки цього ж запиту), потім `intlMiddleware(request)`, і `applyTo()` копіює cookies та заголовки no-cache у будь-яку відповідь (redirect/next-intl). Адреса без мови — спершу next-intl додає мову.
- **Клієнти Supabase:** `server.ts` (користувач, RLS) — новий на кожен запит; `admin.ts` (secret key, обходить RLS) — лише сервер. Браузерного клієнта поки немає (не потрібен).
- **Next 16 Cache Components + Instant Navigation:** читання cookies/часу — лише в компонентах усередині `<Suspense>`, **близько до місця читання** (на рівні сторінки, не лише в макеті); у `getStaff()` спершу `await connection()` (інакше Supabase читає `Date.now()` під час пререндеру). `loading.tsx` для цього не достатньо. Група `(app)` — захищені екрани, `login` і `no-access` — поза нею.
- **Dev-лог Next 16 друкує аргументи Server Action** (prevState) — у стан форм не класти персональні дані (email тримаємо в `useState` форми).
- Новий каталог маршруту під час `next dev` може дати 404 — перезапустити dev-сервер.
- **Типи бази:** `npx supabase gen types typescript --remote --schema public > src/lib/supabase/database.types.ts` — після кожної міграції.
- **Стилі:** токени макета в `src/app/globals.css` (`bg-canvas`, `text-ink`, `text-muted`, `text-accent`, `bg-accent-soft`, `border-line`, `bg-chip`, `text-info`…), шрифт Manrope через `next/font` (самохостинг). Компоненти: `src/components/bottom-nav.tsx`, `screen-header.tsx` (`ScreenHeader`, `EmptyCard`, `capitalize`). Відступи iPhone — `env(safe-area-inset-*)`.
- **PWA:** `src/app/manifest.ts` → `/manifest.webmanifest`; іконки `public/icons/`; Next 16 пише `mobile-web-app-capable` (не `apple-…`) — iOS 26 відкриває standalone (перевірено на iPhone Євгена).
- **`services.code`** — `^[a-z][a-z0-9_]{1,59}$`, unique, не змінюється. Seed: `npx supabase db query --remote --yes -f supabase/seed/services.sql` (оновлює за кодом, `active` не чіпає).
- `INSERT … SELECT … UNION ALL` з текстовими літералами для enum-колонки — потрібне явне `::public.app_role`.
- `/favicon.ico` → 404 (Chrome за звичкою; іконка задана `<link>`), нешкідливо.

## Технічні нотатки (R1.2)

- **Міграції:** `20261214202420_r1_2_clients_rpc` — `search_clients` (пошук ім'я / контакти / ≥ 3 цифри телефону, `%` і `_` буквально; фільтри статус/джерело — за **останнім** зверненням), `find_possible_duplicates` (точний збіг телефону E.164 або посилання, ім'я не порівнюється, без злиття), `create_client` (клієнтка + контакти + перше звернення атомарно), `update_client`, `private.sync_client_channels` (форма надсилає повний список ручних контактів; API-ID не чіпає). `20261215175048_r1_2_inquiry_rpc` — CHECK `inquiries_lost_needs_reason_chk`, `set_inquiry_status`, `set_inquiry_next_action`. Усі функції SECURITY INVOKER, `search_path = ''`, EXECUTE лише authenticated/service_role.
- **Правила статусів (у базі):** «Втрачено» лише з причиною; інший статус стирає причину; «Втрачено»/«Закрито» прибирають наступну дію; «Записалась» — лишає. Наступна дія — **день**, зберігається як 10:00 Europe/Warsaw; «на сьогодні» (R1.4): `(next_action_at at time zone 'Europe/Warsaw')::date`.
- **Назви статусів (рішення Євгена 15.12):** `awaiting_irina` — «Чекає відповіді» (клієнтка чекає підтвердження запису / оцінки фото від Ірини; з R3 ставитиме AI-агент), `awaiting_client` — «Приймає рішення». Решта: Нове, Записалась, Закрито, Втрачено. `follow_up_due` («Дописати») — прихований до R2. Значення enum не змінювались.
- **Нормалізація контактів** — `src/lib/contacts.ts` (libphonenumber-js, PL за замовчуванням; Instagram → `https://www.instagram.com/<нік>`, Facebook/Messenger → `https://www.facebook.com/<нік або profile.php?id=…>`). База лише порівнює нормалізовані значення.
- **Джерело «Сайт»** не показується в ручних кнопках (`MANUAL_SOURCES`): CHECK вимагає `privacy_notice_version`, такі звернення створює лише форма R1.5. У фільтрі списку — є.
- **Server Actions** `src/lib/client-actions.ts`, `src/lib/inquiry-actions.ts`: після запису `refresh()` з `next/cache` (Next 16). Параметри RPC без default передаються явно навіть як `null` (генератор типів не позначає їх nullable — приведення типу з коментарем).
- **Next 16:** проп `error.tsx` — `retry` (не `reset`). `error.tsx` є в `(app)` (меню лишається) і в `[locale]` (помилки макета `(app)`). `BottomNav` читає `usePathname()` у `<Suspense>` з fallback `BottomNavView` без підсвітки — інакше на динамічних маршрутах `/clients/[id]` помилка «blocking prerender».
- **Картка клієнтки** за макетом: кнопки зв'язку лише наявних контактів; кнопка «Facebook» (не «Messenger») відкриває профіль — Meta не відкриває чат за посиланням на особистий профіль. «Історія» записів — R1.3, «Підготувати повідомлення» — R2.
- **Тести міграцій:** тимчасовий `postgres:17-alpine` + заглушки `auth` (ролі, `auth.users`, `auth.uid()` з `request.jwt.claim.sub`), застосувати всі міграції по черзі, тести від `set role authenticated`. 9 тестів R1.2 пройшли.
- `db query --remote` у режимі агента вимагає `--read-only` (читання) або `--yes` (зміни — лише з «так» Євгена).

## Технічні нотатки (R1.3)

- **Міграція** `20261215193931_r1_3_appointments_rpc`: `create_appointment(клієнтка, послуга, дата, час, [звернення], [тривалість], [ціна], [нотатка], [actor])` → uuid; `reschedule_appointment(запис, дата, час, [тривалість], [причина], [actor])`; `cancel_appointment(запис, cancelled_by, причина, [actor])`; `set_appointment_outcome(запис, completed|no_show, [actor])`; `calendar_appointments(p_from, p_days)` — записи (крім скасованих) з місцевими `local_date` / `local_start` / `local_end` і назвою послуги трьома мовами.
- **Час:** інтерфейс передає дату й час **за Варшавою**, у `timestamptz` переводить база (`(дата + час) at time zone 'Europe/Warsaw'`). Межі дня/тижня в календарі — теж у базі. У JS — лише арифметика днів (`src/lib/calendar.ts`, Date на 12:00 UTC).
- **Перетин:** RPC ловить `exclusion_violation` і повторно кидає `23P01` з повідомленням `appointment_overlap`, у `DETAIL` — id конфліктного запису (supabase-js: `error.details`). Застосунок показує «Цей час зайнятий: 10:00–12:00 · Марта В.» (`getConflict`). Захист — лише constraint.
- **Інші коди:** `22023` — неправильне значення, `P0002` — не знайдено / RLS не показує, `55000` — дія неможлива в цьому стані (перенести скасований, «завершено» до початку). Переклад кодів — `src/lib/appointment-actions.ts`.
- **Історія:** RPC ставлять `set_config('leo.change_reason' / 'leo.actor_type', …, true)` перед зміною і **очищають після** (щоб не «протекло» в наступні зміни транзакції). Причина скасування береться тригером з `cancellation_reason`. Форматування «було → стало» — `src/lib/appointment-history.ts` (серверне, Intl у Europe/Warsaw).
- **Правила:** звернення → `booked` через `set_inquiry_status` (+ послуга запису, якщо в зверненні порожньо); «відкрите» звернення = new / awaiting_irina / awaiting_client / follow_up_due; скасування статус звернення не змінює; `completed ↔ no_show` можна, назад у `scheduled` — ні; неактивну послугу для нового запису не обрати.
- **Next 16:** клієнтська форма на тому самому маршруті зберігає стан між переходами (змінюється лише query) — **`key` з вхідних даних** обов'язковий для форм, що ініціалізуються з `searchParams`/даних сервера. `Date.now()` у серверному компоненті лінтер (`react-hooks/purity`) не пропускає — винесено в `hasStarted()`.
- **Маршрути:** `/calendar?d=YYYY-MM-DD&v=day|week`, `/appointments/new?client=…|date=…&time=…`, `/appointments/[id]`.
- **Тести міграції** — як у R1.2, скрипти лише в scratchpad сесії (не в репо). 8 груп R1.3 пройшли.
- **Dev:** у папці може працювати `next dev` з іншої сесії на :3000 — `preview_start` тоді падає («Another next dev server»); відкривати http://localhost:3000 напряму. Прод-сесії в панелі браузера немає (вхід — лише Євген/Ірина).

## Технічні нотатки (R1.4)

- **Міграція** `20261215200855_r1_4_today_rpc` (лише читання, STABLE, SECURITY INVOKER, `search_path=''`, EXECUTE authenticated/service_role): `today_inquiries()` — звернення зі статусом `new` / `awaiting_irina` **або** з наступною дією на сьогодні чи раніше; прапорці `needs_reply`, `action_due`, `action_overdue`; порядок: прострочені → на сьогодні → решта (довше чекає — вище), `message_preview` ≤ 160 символів. `unmarked_appointments(p_limit 1–100, за замовч. 50)` — `scheduled`, що почалися **до** сьогоднішньої доби за Варшавою, свіжіші першими. Записи на сьогодні — наявна `calendar_appointments(сьогодні, 1)`. «Сьогодні» рахує база від `now()`.
- **Назва файлу міграції** — мітка часу має бути **пізніша за попередню** (R1.3 названо за місцевим часом, `date -u` дав раніший час → перейменовано). Перевіряти `ls supabase/migrations` перед `db push`.
- **Екран «Сьогодні»** (`src/app/[locale]/(app)/page.tsx`): «Тиждень →» (`/calendar?v=week`), кнопки «+ Клієнтка / + Звернення / + Запис», блок «Позначте вчорашні / минулі візити» (`src/components/unmarked-visit.tsx`, `set_appointment_outcome` + `refresh()` → рядок зникає), «Записи сьогодні», «Звернення». «Вийти» — унизу (у макеті в шапці «Тиждень →»). Кнопка голосу й «Написати сьогодні» — не в R1.
- **«+ Звернення»** — `/inquiries/new` (`src/components/client-picker.tsx`, RPC `search_clients` через `findClients`) → `/clients/[id]?add=inquiry` → `NewInquiry initialOpen` (з `key`, прокрутка в поле зору). Нова клієнтка — `/clients/new` (одразу з першим зверненням).
- **Тести міграції:** 5 груп у тимчасовому `postgres:17-alpine` (склад і порядок, межа доби 00:00 / 23:30 за Варшавою, ліміт, підсумок прибирає запис, RLS без профілю, anon → відмова); скрипти — у scratchpad сесії (питання 35).
- Тексти — `Today.*` і `NewInquiryPage.*` у трьох мовах; ключ `Today.hello` прибрано (замість нього `signedInAs`).

## Технічні нотатки (R1.5a)

- **Міграція** `20261215203400_r1_5_submit_inquiry`: `public.submit_inquiry(p_idempotency_key, p_first_name, p_phone (E.164), p_language, p_privacy_notice_version, [p_service_id], [p_preferred_time_note], [p_message], [p_instagram_url https://www.instagram.com/<нік>], [p_marketing_consent], [p_consent_text_version], [utm×3])` → `(inquiry_id, client_id, is_new)`. **`is_new = false` = повтор ключа → Telegram не надсилати.** EXECUTE лише `service_role` (серверний маршрут із secret key). Помилки — `22023`, повідомлення = назва поля (без даних клієнтки).
- **Правило 4 розд. 3.3:** телефон + `private.normalize_name` (trim, один пробіл, lower) збігаються з `first_name` або «ім'я прізвище» → звернення до наявної; лише телефон → нова клієнтка з `possible_duplicate_of`. Мова наявної не перезаписується.
- **Ідемпотентність:** `pg_advisory_xact_lock` на ключ — одночасна друга відправка чекає й отримує `is_new=false` (перевірено).
- **Строки 7.4:** `private.purge_expired_inquiries(p_months=24, p_dry_run=false)` → кількості. Видаляє звернення без запису (`updated_at` старше строку, на нього не посилається запис) і клієнток без активності, записів, звернень і **чинної згоди**. Право — лише власник (`postgres`); тимчасова роль `db query --remote` викликати не може → `pg_cron` (R1.5b) створювати міграцією від `postgres`.
- **plpgsql:** якщо `returns table (client_id …)` збігається з колонкою — `#variable_conflict use_column`.
- **Тексти приватності** — `src/content/privacy.ts`: `PRIVACY_NOTICE_VERSION = "2026-12-v1"`, `MARKETING_CONSENT_VERSION = "mkt-2026-12-v1"`, політика (8 розділів), `formNotice`, `formCheckbox` (з `{link}`), `marketingCheckbox` — pl/uk/ru. Зміна змісту → нова версія. Реквізити — CEIDG (адреса місця діяльності, email `protkinapl@gmail.com`).
- **Telegram (рішення Євгена 15.12):** повна картка заявки — ім'я, телефон (`tel:`), послуга + ціна, бажаний час, коментар, Instagram, UTM, позначка «можливий дублікат» / «повторне звернення», кнопка «Відкрити в застосунку». Без кнопок «Беру»/«Не цільова» (R2+).
- Тести R1.5a — scratchpad сесії (питання 35).

## Технічні нотатки (R1.5b)

- **Сайт:** `src/app/[locale]/(site)/zapis` (форма) і `/privacy`; `noindex`, без PWA-маніфесту. Обробка — server action `src/lib/public-inquiry-actions.ts`, порядок: пастка `website` → поля (`contacts.ts`) → rate limit (`src/lib/rate-limit.ts`, у пам'яті: IP 5/10 хв, усього 60/год) → Turnstile → `submit_inquiry` → Telegram через `after()` лише при `is_new`. У логах — лише коди помилок. Форма надсилається через `onSubmit` + `startTransition` (React 19 `<form action>` скидає галочки після помилки).
- **Домени** (`src/proxy.ts`, `src/lib/site-hosts.ts`): роль за заголовком `Host` (Caddy його зберігає; `nextUrl.hostname` — внутрішня адреса). `leoluxe.pl`: `/` → `/<мова>/zapis`, усе інше → `app.`; `app.leoluxe.pl`: `/zapis`, `/privacy` → `leoluxe.pl`. Dev: `site.localhost:3000` ↔ `app.localhost:3000`; чистий `localhost` — усе відкрито.
- **Вхід з посиланням:** без сесії → `/<мова>/login?next=<шлях>` (`src/lib/next-path.ts` приймає лише внутрішній шлях); після входу — назад на сторінку. Перевірено Євгеном з кнопки Telegram.
- **Turnstile** (`src/lib/turnstile.ts`, `src/components/site/turnstile-widget.tsx`): explicit render, `interaction-only`, action `inquiry`; перевірка hostname (`leoluxe.pl`, `localhost`, `site.localhost`) і action. Без секрету: dev — пропускає з попередженням, production — відмова. Ключі **`TURNSTILE_SITE_KEY`** (не `NEXT_PUBLIC_…`: читається на сервері під час запиту, ребілд не потрібен) і `TURNSTILE_SECRET_KEY`. Віджет «Leo Luxe форма» (Managed, `leoluxe.pl` + `localhost`) — в акаунті Cloudflare Євгена. Тестові ключі Cloudflare `1x…AA` (pass) / `2x…AA` (fail) — для локальних перевірок.
- **Telegram** (`src/lib/telegram.ts`, `src/lib/inquiry-notify.ts`): HTML з екрануванням, 3 спроби, 429 `retry_after`, токен у логи не потрапляє. Картка: «🔥 Нова заявка з сайту», «🔁 Повторне звернення» / «⚠️ Можливий дублікат», ім'я, телефон (Telegram сам робить його клікабельним — `tel:` не потрібен і не підтримується в кнопках), послуга + ціна, час, коментар, Instagram, мова + UTM. Кнопка **«Відкрити картку клієнтки»** (рішення Євгена 15.12) → `https://app.leoluxe.pl/clients/<id>`. `TELEGRAM_CHAT_ID` — кілька через кому.
- **iOS:** посилання з Telegram відкривається в браузері (Safari / вбудований браузер Telegram), не в PWA з головного екрана — обмеження iOS; у браузері окремий вхід (один раз).
- **`pg_cron`** (міграція `20261215220922_r1_5b_purge_cron`): 1.6.4 у `pg_catalog`; завдання `purge-expired-inquiries`, `0 3 1 * *` UTC, від `postgres`, active. Перший запуск 01.01.2027 — перевірити `cron.job_run_details` (питання 44).
- **VPS `/opt/leo-smart/.env`:** + `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (скопійовано з `/opt/leo-backup/.env` на сервері), `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`. Копія до змін — `.env.bak-2026-12-15`.
- **Демо-дані:** `supabase/seed/demo-r1.sql` (10 вигаданих клієнток з міткою `[ДЕМО]`, телефони `+48500000101…110`) і `demo-r1-cleanup.sql`. Після тестів R1.5b база порожня (клієнтки, звернення, записи — 0; послуги 14, профілі 2).
- **⚠️ Тестові номери можуть бути справжніми:** `+48 500 000 001` належить реальному користувачу Telegram. На тестові номери не дзвонити й не писати; у тестах — лише вигадані імена з позначкою «Тест».

## Релізи

| № | Реліз | Статус |
|---|---|---|
| R0 | Підготовка | ✅ 14.12 (R0.1–R0.6; верифікація Meta — крок Ірини, не блокує R1–R3) |
| R1 | CRM Lite + форма + Telegram-посилання | ⏳ R1.0 ✅ (план + схема), R1.1 ✅ (вхід + PWA), R1.2 ✅ (клієнтки й звернення), R1.3 ✅ (записи й календар), R1.4 ✅ («Сьогодні»), R1.5a ✅ (база + тексти), R1.5b ✅ (форма + Telegram), далі R1.6 |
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
| R0.6 | Meta (верифікація бізнесу) + baseline з Google Таблиць голосового агента | Портфоліо підготовлено, фірму знайдено в реєстрі (лишився паспорт Ірини); baseline записано | ✅ 14.12 |

## План R1 (сесії) — погоджено Євгеном 14.12

| # | Сесія | Що робимо | DoD | Стан |
|---|---|---|---|---|
| R1.0 | План + схема | 8 таблиць, enum-и, RLS (owner/admin), явні GRANT, exclusion constraint, тригери історії | Міграція застосована; без входу таблиці не видно; два записи на той самий час база відхиляє | ✅ 14.12 |
| R1.1 | Вхід + каркас PWA | `@supabase/ssr`, вхід Ірини й Євгена, `profiles`, захищений `app.leoluxe.pl`, manifest + іконки, навігація лише з екранами R1, стилі з макета, довідник `services` | Ірина входить з iPhone, PWA на головному екрані; без входу — лише сторінка входу; послуги внесено | ✅ 14.12 (PWA перевірено на iPhone Євгена; **iPhone Ірини — відкрите питання 28**) |
| R1.2 | Клієнтки й звернення | Список (пошук, фільтр статус/джерело), картка, створення/редагування клієнтки, каналів, звернення; канал/мова/причина втрати — кнопками; попередження про дублікат | Ірина за 3–5 дотиків додає клієнтку й звернення і знаходить їх пошуком | ✅ 15.12 (перевірено Claude у браузері на вигаданих даних; **тест Ірини — питання 32**) |
| R1.3 | Записи й календар | День/тиждень; створити, перенести, скасувати, не прийшла, завершено — RPC з зрозумілою помилкою перетину; історія змін | Запис за 3–5 дотиків; перетин відхиляє база; історія «було → стало» | ✅ 15.12 (перевірено Claude у браузері на вигаданих даних; **тест Ірини — питання 34**) |
| R1.4 | «Сьогодні» | Записи на сьогодні, нові звернення й ті, що чекають Ірину, кнопки «+»; блок «позначте вчорашні візити» | Ірина бачить свій день; вчорашні візити без статусу підсвічені | ✅ 15.12 (перевірено Claude у браузері на вигаданих даних; **тест Ірини — питання 37**) |
| R1.5a | База + тексти приватності | `submit_inquiry` (ідемпотентний), `purge_expired_inquiries` (7.4), тести, push; політика й галочки PL/UA/RU (`src/content/privacy.ts`) | Функції в хмарі, права перевірено; тексти готові | ✅ 15.12 |
| R1.5b | Форма + Telegram | Сторінки форми й політики на `leoluxe.pl`, розділення доменів (`proxy.ts`), Turnstile, rate limit, Telegram (повна картка + «Відкрити картку клієнтки»), `pg_cron` щомісяця, деплой | Тестова (вигадана) заявка реєструється один раз і за < 10 с приходить у Telegram; політика опублікована, версія записується у звернення | ✅ 16.12 (тест Євгена з iPhone на проді) |
| R1.6 | Приймання R1 | Тест Ірини на iPhone, деплой, аудит RLS, тест відновлення в новий проєкт Supabase | DoD R1 зі специфікації виконано, Ірина підтвердила | — |

**Рішення 14.12 (RODO):** розд. 7.5 закрито рішенням Євгена (див. відкрите питання 1) — форма запускається після R1.5 з політикою й галочкою.

**Рішення 14.12 (два джерела правди):** на час R1 голосовий агент лишається на Google Таблицях, застосунок — на Supabase (два джерела паралельно). Після R1 — одноразовий імпорт і перенесення всього в Supabase (n8n перемикається на Supabase); коли саме — вирішити в R1.6.

## Відкриті питання

1. ~~Юридичні питання RODO (розд. 7.5)~~ — **закрито рішенням Євгена 14.12** (за порадою юриста): поки застосунком користується лише Ірина, достатньо політики конфіденційності + інформації про обробку + галочки у формі; фото брів (без обличчя) клієнтки надсилають самі. Документи готує Claude у R1.5. До теми не повертаємося до масштабування на інших майстрів/клієнтів.
2. ~~Звірити довідник Leo Luxe з прайсом~~ — довідник внесено з таблиці послуг голосового агента (R1.1). Якщо Ірина змінить ціни — оновити `supabase/seed/services.sql` і запустити знову.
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
21. ~~Тестовий користувач `backup-test@example.invalid`~~ — лишаємо (R1.1): без профілю, для тестів відновлення.
22. Чистка старих образів `leo-smart` на VPS: лишити `fe23db8` (поточний) і `2e18937` (відкат), `fbcad72`, `df0cbc2`, `8ce8582` і `b81f547` можна видалити (з «так»).
23. **Верифікація Meta — крок Ірини:** увійти у свій Facebook → ProMarketing → Центр безопасности → «Начать подтверждение» → запис «LEO LUXE IRYNA PROTKINA» → «Подтверждение личности» → паспорт. Потім перевірити статус «На рассмотрении». Крайній строк — до початку R4 (бажано в найближчі тижні).
24. Телефон компанії в портфоліо — Євгена (рішення Євгена 13.12). Якщо Meta відмовить через телефон — повернути номер Ірини й подати знову. Коли Ірина купить робочий номер — ставити на сторінку FB/Instagram; портфоліо не чіпати без потреби.
25. Двофакторна автентифікація в портфоліо ProMarketing («Никто» → для адмінів) — рішення Євгена.
26. Creative Forge лежить у ProMarketing (після верифікації — формально під JDG Ірини); винести в окреме портфоліо — за потреби.
27. Застосунок Meta for Developers і вибір use cases (Messenger + Instagram, Unified Login) — на початку R4; App Review — після робочого бота й політики конфіденційності (розд. 7.5).
28. **Ірина: встановити PWA і увійти зі свого iPhone** (останній пункт DoD R1.1). Safari → `app.leoluxe.pl` → Поділитися → «На початковий екран» → відкрити з іконки → email + пароль (Євген передає) → «Зберегти пароль». Перевірити: повноекранно, «Вітаю, Ірина», після закриття — без повторного входу.
29. `leoluxe.pl` зараз теж показує сторінку входу (один застосунок на обидва домени). Розділення «`leoluxe.pl` — форма, `app.` — застосунок» — у R1.5.
30. Іконка застосунку — тимчасова монограма «L» (`scripts/generate-icons.mjs`); замінити, коли буде логотип (питання 3).
31. Supabase CLI 3.5.0 → 3.6.0 (не терміново).
32. **Ірина: спробувати R1.2 на iPhone** (DoD R1.2 перевіряв Claude): додати вигадану клієнтку + звернення за 3–5 дотиків, знайти пошуком, поставити статус і наступну дію; потім видалити її. Разом з п. 28.
33. Попередження про дублікат з'являється при кожному редагуванні клієнтки, яку вже позначили «Це інша людина» (правило «точний збіг, без злиття»). Запам'ятовувати «не дублікат» — разом зі злиттям у R4.

34. **Ірина: спробувати R1.3 на iPhone** (DoD перевіряв Claude): з картки вигаданої клієнтки «+ Запис» → послуга → день → час → «Зберегти»; у календарі дотик на вільну півгодину; перенести, скасувати; потім видалити вигадану клієнтку. Разом з п. 28 і 32.
35. Тести міграцій живуть лише в scratchpad сесій — винести в репо (`supabase/tests/` + скрипт запуску в тимчасовому postgres) окремим невеликим кроком (рішення Євгена).
36. Календар: «вихідні дні / відпустка» Ірини і блокування часу (перерва) — не в R1; за потреби — окремим рішенням.
37. **Ірина: спробувати R1.4 на iPhone** (DoD перевіряв Claude): «Сьогодні» → «+ Звернення» → знайти вигадану клієнтку → джерело → «Зберегти»; запис на вчора → наступного дня в блоці «Позначте вчорашні візити» натиснути «Завершено». Разом з п. 28, 32, 34.
38. «Сьогодні»: сьогоднішні записи, що вже закінчились, кнопок «Завершено / Не прийшла» в списку не мають (лише на екрані запису) — наступного дня вони з'являються в блоці. Якщо Ірина захоче позначати одразу ввечері — додати кнопки й у «Записи сьогодні» (дрібна зміна).

39. ~~Рішення 14.12 (обов'язкова галочка) і 15.12 (Telegram — повна картка)~~ — внесено в базу «Рішення» Notion 16.12 (разом із рішенням про `pg_cron`).
40. Ірина: натиснути Start у Telegram-боті Leo Smart (потрібно до запуску форми для неї; тест R1.5b — на chat_id Євгена).
41. ~~Cloudflare Turnstile~~ — віджет створено, ключі в `.env.local` і `/opt/leo-smart/.env` (R1.5b). Ім'я змінної — `TURNSTILE_SITE_KEY` (не `NEXT_PUBLIC_…`). Ключі також зберегти в Bitwarden, якщо ще ні.
42. **Rate limit у пам'яті контейнера** скидається при кожному деплої/перезапуску; для одного екземпляра достатньо. Якщо з'явиться спам — Turnstile в режимі «Non-interactive» або ліміт у базі.
43. Чистка образів на VPS: зараз 8 образів `leo-smart` (~300 MB кожен); лишити `31498c7`, `455c0f0`, `fe23db8`, решту видалити (з «так») — разом з п. 22.
44. **01.01.2027 (після 05:00):** перевірити перший запуск `pg_cron` — `select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;` (SQL Editor у панелі Supabase) → `succeeded`.
45. Форма зараз доступна всім за адресою `leoluxe.pl` (без посилань з сайту/соцмереж). Перед тим як давати посилання клієнткам — Ірина натискає Start у боті (п. 40), її `chat_id` додається в `TELEGRAM_CHAT_ID` через кому (зміна `.env` на VPS — з «так»).

## Стартовий промпт наступної сесії

```
Сесія R1.6 проєкту Leo Smart («Приймання R1»).
Прочитай CLAUDE.md, docs/STATUS.md (план R1, технічні нотатки R1.1 і R1.5b; відкриті питання 19, 28, 32, 34, 37, 40, 43–45), розд. 10 docs/spec/02-changes-v1.3.1.md (DoD R1), docs/runbooks/restore.md (розділ B) і docs/runbooks/deploy.md.
Факти: R1.5b закрито 16.12 — форма leoluxe.pl/<мова>/zapis і політика PL/UA/RU на проді, Turnstile, rate limit, Telegram-картка з кнопкою «Відкрити картку клієнтки», pg_cron щомісяця. Задеплоєно leo-smart:31498c7 (відкат 455c0f0). У базі немає клієнток (тестові дані видалено); демо-дані — supabase/seed/demo-r1.sql (+ demo-r1-cleanup.sql).
Мета (DoD R1): Ірина на своєму iPhone пройшла сценарії R1 (вхід у PWA, клієнтка + звернення, запис і календар, «Сьогодні», заявка з форми → Telegram) і підтвердила; аудит RLS (anon і authenticated без ролі нічого не бачать, service_role лише там, де треба); аварійне відновлення бекапу в новий проєкт Supabase перевірено.
Кроки: (1) чек-лист DoD R1 зі специфікації — що вже виконано, чого бракує; (2) аудит RLS і GRANT у хмарі (лише читання); (3) тест відновлення в новий тимчасовий проєкт Supabase (restore.md, розділ B; створення/видалення проєкту — з мого «так»); (4) сценарій для Ірини на iPhone (короткий, покроковий, з демо-даними) + її Start у Telegram-боті й chat_id у TELEGRAM_CHAT_ID; (5) виправлення за результатами, деплой; (6) видалення демо-даних, документи, Notion.
Не робити: «Написати сьогодні» (R2), AI-чат і лендинг (R3), Meta (R4), календар Google (R5), голос (R6).
Тестові номери можуть належати реальним людям — не дзвонити й не писати на них.
Працюємо по одному кроку. Зміни на VPS, в акаунтах (Supabase, Cloudflare, Telegram), DNS, db push --remote і видалення даних — лише після мого «так».
```
