# Leo Smart — поточний стан

Оновлено: 10.12.2026 (після сесії R0.1) · Поточний реліз: **R0 (підготовка)** · Діюча специфікація: v1.3.1

## Що вже готово

| Що | Стан |
|---|---|
| Домен | ✅ `leoluxe.pl` — OVH, на Євгена як приватну особу; DNS OVH (dns17 / ns17.ovh.net); власника підтверджено (NIS2) 09.12. DNS-записи ще **не** змінювались |
| GitHub | ✅ приватний репозиторій `git@github.com:EugeneBerg-AI/leo-smart.git`, гілка `main`, код запушено (R0.1) |
| Git на Mac | ✅ user.name `EugeneBerg`, email — noreply-адреса GitHub, `init.defaultBranch main`. SSH-ключ `~/.ssh/id_ed25519` (з паролем, пароль у Keychain), доданий у GitHub; `~/.ssh/config` для github.com |
| Локальний проєкт | ✅ Next.js 16.5.1 (App Router, TS strict, Tailwind 4, ESLint, `src/`), next-intl 4.17.1 (pl / uk / ru, основна `pl`), заглушка головної, `GET /api/health`, `.env.example` (порожній). `npm run dev` → http://localhost:3000 |
| Supabase | ✅ організація «Leo Luxe», план Free, проєкт створено (регіон Frankfurt — перевірити в R0.2) |
| Google Drive | ✅ папка `LeoSmart-backups` (акаунт Євгена) |
| MacBook (macOS 26, Apple Silicon arm64) | ✅ Node.js v24.20.0, npm 11.19.0, Git 2.43.0, Docker 29.7.2, Homebrew 6.0.22, VS Code, Claude Code 2.1.341 |
| VPS | Aruba Cloud `n8n-vps-01`, на ньому працюють n8n і голосовий агент. Вхід root за паролем — перевести на SSH-ключ у R0.3 |
| Ще не зроблено | Telegram-бот Leo Smart (@BotFather; «/start» від Євгена й Ірини) · акаунт Meta for Developers + заявка на верифікацію · менеджер паролів (уточнити, чи є) |

Секрети (паролі, ключі, токени) — лише в менеджері паролів Євгена й у `.env`. Ніколи в чаті, Git чи цих файлах.

## Технічні нотатки (R0.1)

- **Next 16:** колишній `middleware.ts` тепер `src/proxy.ts`. Увімкнено `cacheComponents` (стандарт шаблону 16.5) — тому в маршрутах **не** можна `export const dynamic`; динамічність — через `await connection()` (див. `/api/health`).
- **next-intl:** мова береться через `next/root-params` у `src/i18n/request.ts`; кореневий макет — `src/app/[locale]/layout.tsx` (окремого `src/app/layout.tsx` немає й не потрібно). `setRequestLocale` не використовуємо (застарілий підхід).
- **AGENTS.md** створює й підтримує сам `next dev` (підказка агентам читати документацію в `node_modules/next/dist/docs/`). Комітимо як є, не редагуємо.
- **git push** з Claude Code заблокований автоматичним режимом — push робить Євген сам у терміналі (`git push`).
- npm 11 пропустив install-скрипт `@swc/core` (залежність інструмента витягування текстів next-intl); збірка й dev не залежать від нього.

## Релізи

| № | Реліз | Статус |
|---|---|---|
| R0 | Підготовка | ⏳ в роботі (R0.1 ✅) |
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
| R0.2 | Supabase: підключення, перша порожня міграція, health check з перевіркою бази | `/api/health` → OK із Supabase | наступна |
| R0.3 | VPS: аудит ресурсів і того, що запущено; безпечний SSH (ключ, без пароля) без шкоди для n8n | Висновок про ресурси; вхід за ключем | — |
| R0.4 | Деплой: Dockerfile, docker-compose, Caddy, DNS `leoluxe.pl` / `app.leoluxe.pl`, HTTPS | Сайт відкривається на домені через HTTPS | — |
| R0.5 | Бекап і відновлення за розд. 11 v1.3.1 + Telegram-бот (сповіщення Євгену) | Нічний бекап, перший тест відновлення, runbook | — |
| R0.6 | Meta (верифікація бізнесу, застосунок) + baseline з Google Таблиць голосового агента | Заявку подано, baseline записано | — |

## Відкриті питання

1. Юридичні питання RODO (розд. 7.5 v1.3.1) — до публічного запуску форми в R1.
2. Звірити довідник Leo Luxe з прайсом.
3. Leo Smart чи Smart Leo — разом із логотипом.
4. Документи бази знань по послугах — до R3.
5. 4–6 фото загоєних результатів / до-після.
6. Менеджер паролів: чи є, який — потрібен для R0.2 (ключі Supabase) і R0.5 (ключ `age`).

## Стартовий промпт наступної сесії

```
Сесія R0.2 проєкту Leo Smart.
Прочитай CLAUDE.md, docs/STATUS.md і розділи 3, 7.6, 11 у docs/spec/02-changes-v1.3.1.md.
Мета сесії: підключити Supabase до локального проєкту.
1) Перевір, що проєкт Supabase у регіоні Frankfurt (eu-central-1); скажи, де це видно в панелі.
2) Перевір в актуальній документації Supabase, які зараз ключі API (publishable / secret чи anon / service_role) і який пакет для Next.js App Router (@supabase/ssr?) — не вгадуй.
3) Допиши назви змінних у .env.example (порожні); значення я сам вставлю в .env.local — не проси їх у чаті.
4) Встанови Supabase CLI, `supabase init`, прив'яжи до проєкту, створи першу порожню міграцію в supabase/migrations/ (без таблиць R1 — це R1).
5) Розшир GET /api/health: перевірка з'єднання з базою (status ok / degraded), без витоку деталей помилки назовні.
6) Перевір локально (npm run dev, curl /api/health), закоміть. Push роблю я сам (git push у терміналі).
VPS, деплой і схема R1 — НЕ в цій сесії.
Працюємо по одному кроку: пояснення → команда → я підтверджую → перевірка.
В кінці — онови docs/STATUS.md, docs/JOURNAL.md і дай стартовий промпт для R0.3.
```
