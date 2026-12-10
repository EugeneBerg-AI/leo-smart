# Журнал сесій Leo Smart

Формат: дата · реліз/сесія · виконано · рішення · проблеми · наступний крок. Без секретів і даних клієнток.

## 08–09.12.2026 · Підготовка (чат у проєкті claude.ai)
- Виконано: специфікація v1.3.1 (8 таблиць R1, без workspace_id, обсяг R1, RODO, бекап, client_channels); домен leoluxe.pl (OVH); GitHub LeoSmart; Supabase; папка LeoSmart-backups; перевірка Mac.
- Рішення: розробка ведеться в Claude Code (вкладка «Код», локальна папка), кожен етап — нова сесія; пам'ять між сесіями — docs/STATUS.md.
- Наступний крок: сесія R0.1.

## 10.12.2026 · R0 · сесія R0.1 (Claude Code)
- Виконано: git-ідентичність (noreply-адреса GitHub), SSH-ключ ed25519 з паролем + Keychain, доданий у GitHub; `git init`, remote `EugeneBerg-AI/leo-smart`; Next.js 16.5.1 (App Router, TS strict, Tailwind 4, ESLint, `src/`), next-intl 4.17.1 (pl/uk/ru), заглушка головної, `GET /api/health`, `.env.example`, `.gitignore`; перевірено tsc, lint, build, dev, curl; 2 коміти запушено.
- Рішення: основна мова маршрутів — `pl`; залишено `cacheComponents` (стандарт Next 16.5) і next-intl через `next/root-params`; шрифти Google прибрано до R1 (дизайн — з макета); назви змінних Supabase в `.env.example` — у R0.2 за документацією; email прибрано з STATUS.md.
- Проблеми: репозиторій називається `leo-smart`, а не `LeoSmart` (з'ясовано); `git push` із Claude Code блокує автоматичний режим — push робить Євген; email лишився в історії першого коміту (приватний репозиторій, не секрет).
- Наступний крок: сесія R0.2 (Supabase).

## 10.12.2026 · R0 · сесія R0.2 (Claude Code)
- Виконано: перевірено регіон Supabase — був West EU (Ireland); створено новий проєкт `leo-smart` у Central EU (Frankfurt), ірландський видалено. Перевірено документацію Supabase (ключі publishable/secret, `@supabase/ssr` + `supabase-js`, CLI). `.env.example` — 3 змінні; `.env.local` заповнено Євгеном (chmod 600). Supabase CLI 3.5.0 (npm devDependency), `login`, `init`, `link`. Міграція `20261210012409_health_check` (функція `public.health_check()`, EXECUTE лише service_role) — dry-run, потім `db push --remote`. `@supabase/supabase-js`, `src/lib/supabase/admin.ts`, `/api/health` з перевіркою бази. Перевірено: tsc, eslint, curl ok (200) і змодельований збій (503 degraded, без деталей), права функції (secret → 200, publishable → 401). Коміт `35d4ed0`.
- Рішення: регіон — Frankfurt (новий проєкт замість Ireland); організація лишається `EugeneBerg`; GitHub-інтеграція Supabase вимкнена (міграції застосовуємо свідомо); авто-RLS увімкнено, авто-GRANT вимкнено (явні GRANT у міграціях); нові ключі publishable/secret замість legacy; health check через RPC-функцію, а не `/auth/v1/health`; 503 при degraded; CLI через npm, а не brew; `@supabase/ssr` — у R1.
- Проблеми: Homebrew на M1 стоїть як Intel-версія (`/usr/local`) — Homebrew 6 її не підтримує, `brew install supabase/tap/supabase` упав; обійдено через npm. CLI 3.x без `--remote` цілиться в локальний Docker. Кілька зайвих `supabase login` (зайві токени) через повторний запуск старих команд.
- Наступний крок: сесія R0.3 (аудит VPS + SSH за ключем).

## 10.12.2026 · R0 · сесія R0.3 (Claude Code)
- Виконано: окремий SSH-ключ `~/.ssh/leo_vps_ed25519` (ed25519, з паролем, у Keychain) і `Host leo-vps` у `~/.ssh/config` (копія `config.bak-2026-12-10`). Аудит VPS лише на читання: Ubuntu 24.04, Прага (CZ), 2 vCPU / 3.8 GiB / 39 GB; compose `/opt/n8n` — n8n, postgres, gotenberg, caddy (80/443); ufw + fail2ban активні; ~707 невдалих SSH-входів за добу; затримка до Supabase ~25 мс (TCP). Ключ додано в `authorized_keys` (`ssh-copy-id`), вхід за ключем перевірено в новій сесії; вхід за паролем вимкнено через `sshd_config.d/00-leo-hardening.conf` (копія `sshd_config.bak-2026-12-10`), перевірено: ключ — OK, пароль — `Permission denied (publickey)`; n8n-контейнери не зачеплено. Створено `docs/runbooks/vps.md`.
- Рішення: окремий ключ для VPS (не той, що для GitHub); зміни SSH — окремим drop-in файлом, а не правкою `sshd_config` (відкат = видалити файл); root — `prohibit-password`; другий Caddy не ставимо (80/443 зайняті) — варіант обрати в R0.4; застосунок не збирати на VPS, образ linux/amd64.
- Проблеми: перша спроба входу за ключем — неправильний пароль ключа (розкладка), вирішено через `ssh-add --apple-use-keychain`. Моє припущення про дата-центр в Італії було хибним — сервер у Празі. На VPS очікує перезавантаження (ядро, libc6) і 168 оновлень; n8n на `:latest` — в відкритих питаннях.
- Наступний крок: сесія R0.4 (деплой: Dockerfile, compose, Caddy, DNS, HTTPS).
