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
