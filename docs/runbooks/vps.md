# VPS n8n-vps-01: доступ, аудит, відкат SSH

Оновлено: 13.12.2026 (сесії R0.3, R0.4, R0.5). Секретів тут немає: паролі й ключі лише в менеджері паролів і на Mac.

## Доступ

- Вхід: `ssh leo-vps` (запис у `~/.ssh/config` на Mac → `root@80.211.213.92:22`).
- Ключ: `~/.ssh/leo_vps_ed25519` (ed25519, з паролем; пароль у Keychain macOS і менеджері паролів). Коментар у `authorized_keys`: `leo-vps-macbook`. Відбиток: `SHA256:mdwm…xBHo`.
- **Вхід за паролем через SSH вимкнено** (10.12.2026). root — лише за ключем (`PermitRootLogin prohibit-password`).
- Аварійний доступ без ключа: веб-консоль Aruba (`admin.dc1.computing.cloud.it` → сервер → Console), вхід root за паролем (пароль — у менеджері паролів).
- Новий пристрій → окремий ключ, додати рядок у `/root/.ssh/authorized_keys`.

## Налаштування SSH

- Файл: `/etc/ssh/sshd_config.d/00-leo-hardening.conf` (пріоритет над основним `sshd_config`, бо `Include` стоїть у рядку 11 на початку):
  ```
  PasswordAuthentication no
  KbdInteractiveAuthentication no
  PermitRootLogin prohibit-password
  ```
- Копія основного конфігу до змін: `/etc/ssh/sshd_config.bak-2026-12-10` (сам `sshd_config` не змінювався).
- SSH в Ubuntu 24.04 запускається через `ssh.socket`; зміни застосовуються `sshd -t && systemctl reload ssh` (відкриті сесії не обриваються).

### Відкат (повернути вхід за паролем)

```bash
rm /etc/ssh/sshd_config.d/00-leo-hardening.conf && sshd -t && systemctl reload ssh
```

Перевірка з Mac: `ssh -o PubkeyAuthentication=no leo-vps` → має запитати пароль.

## Аудит 10.12.2026 (знімок)

| Що | Значення |
|---|---|
| ОС | Ubuntu 24.04 LTS, ядро 6.8.0-151, x86_64 (KVM) |
| Розташування | **Прага, CZ** (INTERNET CZ, a.s. — Aruba), ЄС. Часовий пояс системи `Europe/Rome` (той самий зсув, що Warsaw) |
| CPU | 2 vCPU Intel Broadwell 2.0 GHz, load ~0.1 |
| RAM | 3.8 GiB: зайнято 1.5, доступно 2.3; swap 511 MiB → **2 GiB з R0.4** (`vm.swappiness = 1`) |
| Диск | `/` 39 GB, вільно 28 GB; `/boot` 488 MB, зайнято 45 % |
| Docker | 29.10.1; compose-проєкти `/opt/n8n` (`docker-compose.yml` + `docker-compose.override.yml`) і з R0.4 — `/opt/leo-smart` (застосунок, див. `deploy.md`) |
| Контейнери | `n8n-n8n-1` (n8n `:latest`, ~600 MiB, порт лише `127.0.0.1:5678`), `n8n-postgres-1` (postgres:16, ~156 MiB), `n8n-gotenberg-1` (gotenberg:8, ~291 MiB, ліміт 1.17 GiB), `n8n-caddy-1` (caddy:2, ~15 MiB, **80/443**) |
| Мережі Docker | `n8n_default` (bridge) |
| Caddy | `/opt/n8n/caddy/Caddyfile`: сайт `n8n-automation-hub.duckdns.org` → `n8n:5678` + `/cf-media/*` (статичні файли з `/opt/n8n/media`, «Кузня»); з R0.4 — ще `leoluxe.pl`, `app.leoluxe.pl` → `leo-smart-app:3000`, `www` → 301 (копія в репо: `deploy/caddy/Caddyfile`). Томи `n8n_caddy_data` (сертифікати), `n8n_caddy_config` |
| Голосовий агент | workflow усередині n8n (окремого сервісу немає) |
| Відкриті порти назовні | 22, 80, 443 |
| Firewall | ufw активний: deny incoming, allow 22/80/443 (v4 і v6) |
| fail2ban | активний |
| Невдалі SSH-входи | ~707 за 24 год (до вимкнення пароля) |
| Затримка до Supabase (Frankfurt) | TCP ~25 мс, TLS ~90 мс, повний запит із нового з'єднання ~105 мс |
| Оновлення | 168 доступних (3 security); **потрібне перезавантаження** (libc6, dbus, ядро 6.8.0-155) |

## Висновок щодо ресурсів (для R0.4)

Ресурсів вистачає для контейнера Next.js (`standalone`, ~150–300 MiB) поруч із n8n за умов:

1. **Не збирати** застосунок на VPS (ризик OOM для n8n) — збірка на Mac / GitHub Actions.
2. Образ — `--platform linux/amd64` (Mac M1 = arm64, VPS = x86_64).
3. `mem_limit` для контейнера Next.js (~512m).
4. Swap збільшити до ~2 GiB (зміна на VPS — з «так»).
5. Окремий Caddy не ставити (порти 80/443 зайняті) — додати блоки `leoluxe.pl` / `app.leoluxe.pl` у наявний Caddyfile або винести Caddy в спільний compose; порядок: `.bak` → `caddy validate` → `caddy reload` (без перезапуску контейнера).

## Ризики

| # | Ризик | Що робити |
|---|---|---|
| 1 | Один VPS для n8n і застосунку | ✅ Нічний бекап у Google Drive + Telegram + healthchecks.io (R0.5) |
| 2 | Спільний Caddyfile з n8n | `.bak` → validate → reload |
| 3 | `n8n:latest` | Закріпити версію (окремо, з «так») |
| 4 | Ядро/libc не оновлені, потрібен reboot | Вікно обслуговування вночі, n8n простоює ~1–2 хв |
| 5 | Мало RAM у піку (gotenberg до 1.17 GiB) | mem_limit + swap |
| 6 | arm64 vs amd64 | `--platform linux/amd64` |

## Swap (R0.4)

Файл `/swap`, 2 GiB (було 512 MiB), запис у `/etc/fstab` не змінювався (`/swap none swap sw 0 0`); копія `fstab.bak-2026-12-10`. `vm.swappiness = 1` (налаштування Aruba) — swap лише в крайньому разі.

Відкат до 512 MiB: `swapoff /swap && fallocate -l 512M /swap && mkswap /swap && swapon /swap` (якщо `fallocate` не зменшить файл — спершу `rm /swap`).

## Бекап бази (R0.5)

Деталі — `backup.md`. На VPS:
- `/opt/leo-backup/` (700, root): `.env` (600 — Telegram, `PG*` ролі `leo_backup`, `HC_PING_URL`), `tag.env`, `age-recipient.txt` (лише **публічний** ключ), `rclone/rclone.conf` (600, Google Drive `drive.file`).
- Юніти `/etc/systemd/system/leo-backup.{service,timer}` (03:00 Europe/Warsaw) і `leo-backup-check.{service,timer}` (кожні 6 год). Образ `leo-backup:<sha>` запускається `docker run --rm` (read-only, cap_drop ALL, 384 MB, Nice 10) і одразу видаляється; постійно нічого не працює.
- Образи `postgres:17-alpine` (перевірки входу) і `leo-backup:<sha>` (~170 MB).
- До бази — лише через Session pooler (IPv4), бо в VPS немає IPv6-маршруту.

## Копії конфігів на сервері

| Файл | Створено | Навіщо |
|---|---|---|
| `/etc/ssh/sshd_config.bak-2026-12-10` | R0.3 | до hardening SSH |
| `/etc/fstab.bak-2026-12-10` | R0.4 | до зміни swap |
| `/opt/n8n/caddy/Caddyfile.bak-2026-12-10` | R0.4 | Caddyfile лише з n8n (до доменів Leo Smart) |
| `/opt/leo-backup/.env.bak-2026-12-10-1133`, `.env.bak-2026-12-13-…` | R0.5 | `.env` бекапу до додавання `PG*` і `HC_PING_URL` (містять секрети, 600) |

