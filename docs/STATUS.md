# Leo Smart — поточний стан

Оновлено: 10.12.2026 (після сесії R0.3) · Поточний реліз: **R0 (підготовка)** · Діюча специфікація: v1.3.1

## Що вже готово

| Що | Стан |
|---|---|
| Домен | ✅ `leoluxe.pl` — OVH, на Євгена як приватну особу; DNS OVH (dns17 / ns17.ovh.net); власника підтверджено (NIS2) 09.12. DNS-записи ще **не** змінювались |
| GitHub | ✅ приватний репозиторій `git@github.com:EugeneBerg-AI/leo-smart.git`, гілка `main`, код запушено (R0.1) |
| Git на Mac | ✅ user.name `EugeneBerg`, email — noreply-адреса GitHub, `init.defaultBranch main`. SSH-ключ `~/.ssh/id_ed25519` (з паролем, пароль у Keychain), доданий у GitHub; `~/.ssh/config` для github.com |
| Локальний проєкт | ✅ Next.js 16.5.1 (App Router, TS strict, Tailwind 4, ESLint, `src/`), next-intl 4.17.1 (pl / uk / ru, основна `pl`), заглушка головної, `@supabase/supabase-js` 2.120, `GET /api/health` з перевіркою бази (200 ok / 503 degraded). `npm run dev` → http://localhost:3000 |
| Supabase | ✅ організація `EugeneBerg` (план Free), проєкт `leo-smart`, ref `bazfhgibfhgkjqpdquaw`, регіон **Central EU (Frankfurt) / eu-central-1** (перевірено). Перший проєкт був у Ireland — видалено, створено заново 10.12. Налаштування: GitHub-інтеграція вимкнена, Data API ✅, авто-GRANT нових таблиць ☐, авто-RLS ✅. Ключі — нові publishable / secret (legacy anon/service_role не використовуємо). Значення — у `.env.local` (chmod 600) і менеджері паролів |
| Supabase CLI | ✅ 3.5.0 як devDependency (`npx supabase …`), нативний arm64. `login` (токен у Keychain), `init` (`supabase/config.jsonc`), `link` до `leo-smart`. Міграція `20261210012409_health_check` застосована (`db push --remote`) |
| Google Drive | ✅ папка `LeoSmart-backups` (акаунт Євгена) |
| MacBook (macOS 26, Apple M1 arm64) | ✅ Node.js v24.20.0, npm 11.19.0, Git 2.43.0, Docker 29.7.2, Homebrew 6.0.22, VS Code, Claude Code 2.1.341 |
| VPS | ✅ Aruba Cloud `n8n-vps-01`, **Прага (CZ)**, Ubuntu 24.04, 2 vCPU / 3.8 GiB / 39 GB. Працює compose `/opt/n8n`: n8n (голосовий агент — workflow у n8n), postgres, gotenberg, **caddy (80/443)**. Вхід `ssh leo-vps` **лише за ключем** `~/.ssh/leo_vps_ed25519` (пароль ключа в Keychain); вхід за паролем вимкнено 10.12. Деталі, аудит, відкат — `docs/runbooks/vps.md` |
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

## Релізи

| № | Реліз | Статус |
|---|---|---|
| R0 | Підготовка | ⏳ в роботі (R0.1 ✅, R0.2 ✅, R0.3 ✅) |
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
| R0.4 | Деплой: Dockerfile, docker-compose, Caddy, DNS `leoluxe.pl` / `app.leoluxe.pl`, HTTPS | Сайт відкривається на домені через HTTPS | наступна |
| R0.5 | Бекап і відновлення за розд. 11 v1.3.1 + Telegram-бот (сповіщення Євгену) | Нічний бекап, перший тест відновлення, runbook | — |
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
12. Caddy для R0.4: наявний Caddyfile n8n чи окремий спільний compose — рішення на початку R0.4.

## Стартовий промпт наступної сесії

```
Сесія R0.4 проєкту Leo Smart.
Прочитай CLAUDE.md, docs/STATUS.md, docs/runbooks/vps.md і розділи 7.6 та 11 у docs/spec/02-changes-v1.3.1.md.
Мета сесії: деплой застосунку на VPS n8n-vps-01 — leoluxe.pl і app.leoluxe.pl через HTTPS — БЕЗ шкоди для n8n і голосового агента (workflow у n8n).
Факти з R0.3: Caddy вже працює в compose /opt/n8n і тримає 80/443; RAM запас ~2 GiB; VPS x86_64, Mac M1 arm64; вхід `ssh leo-vps` лише за ключем.
1) Рішення про Caddy: блоки в наявному /opt/n8n/caddy/Caddyfile чи окремий спільний compose — порівняй і порадь, я вирішую.
2) Dockerfile (Next.js standalone, multi-stage, non-root) + docker-compose для застосунку (mem_limit ~512m, мережа n8n_default або спільна), .dockerignore; збірка на Mac з --platform linux/amd64 — НЕ на VPS.
3) Як доставити образ на VPS (registry GHCR чи docker save/load) і де зберігати .env на сервері (chmod 600, не в Git).
4) Swap 512 MiB → 2 GiB (план і лише після мого «так»).
5) DNS в OVH: A-записи leoluxe.pl і app.leoluxe.pl → 80.211.213.92 (покажи план; змінюю після мого «так»).
6) Caddy: .bak-ДАТА → caddy validate → caddy reload; перевірка, що n8n-automation-hub.duckdns.org і /cf-media працюють як раніше.
7) Перевірка: https://app.leoluxe.pl/api/health → 200 ok з базою.
Будь-які зміни на VPS, DNS і в акаунтах — лише після мого явного «так», з копією конфігів і планом відкату.
Працюємо по одному кроку: пояснення → команда → я підтверджую → перевірка.
В кінці — онови docs/STATUS.md, docs/JOURNAL.md, docs/runbooks/ і дай стартовий промпт для R0.5.
```
