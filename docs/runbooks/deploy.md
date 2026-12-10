# Деплой Leo Smart на VPS n8n-vps-01

Оновлено: 10.12.2026 (сесія R0.4). Секретів тут немає.

## Як усе влаштовано

```
Інтернет ─► 80/443 ─► n8n-caddy-1 (compose /opt/n8n) ──┬─► n8n:5678                (n8n-automation-hub.duckdns.org)
                                                       ├─► /srv/media              (…/cf-media/*)
                                                       └─► leo-smart-app:3000      (leoluxe.pl, app.leoluxe.pl; www → 301)
                       мережа Docker: n8n_default (спільна, external для leo-smart)
```

| Що | Де |
|---|---|
| Образ | `leo-smart:<git-sha>` — збирається **на Mac** під `linux/amd64` (`deploy/build.sh`), на VPS не збирається |
| Compose застосунку | `/opt/leo-smart/docker-compose.yml` (копія `deploy/docker-compose.yml`), проєкт `leo-smart`, контейнер `leo-smart-app` |
| Секрети | `/opt/leo-smart/.env` (root, `600`, не в Git): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `APP_TAG` |
| Caddy | `/opt/n8n/caddy/Caddyfile` (копія `deploy/caddy/Caddyfile`). Бекап до R0.4: `Caddyfile.bak-2026-12-10` |
| Обмеження | `mem_limit 512m`, `cpus 1.0`, `cap_drop ALL`, `no-new-privileges`, логи 3×10 MB; портів назовні немає |
| Health | `https://app.leoluxe.pl/api/health` → 200 `{"status":"ok","checks":{"database":"ok"}}`; Docker HEALTHCHECK кожні 30 с |
| Сертифікати | Let's Encrypt, Caddy отримує й оновлює сам (том `n8n_caddy_data`) |
| DNS (OVH) | A `leoluxe.pl`, `www`, `app` → `80.211.213.92`, TTL 300. MX/SPF/TXT/ftp — без змін |

## Оновити застосунок (звичайний деплой)

Усе з кореня проєкту на Mac. Зміни мають бути закомічені (інакше тег буде `…-dirty`).

1. Зібрати образ:
   ```bash
   ./deploy/build.sh
   ```
   Наприкінці — `Готово: leo-smart:<sha>` і `Архітектура: amd64`.

2. Доставити образ на VPS (~30 MB стиснуто):
   ```bash
   docker save --platform linux/amd64 leo-smart:<sha> | gzip | ssh leo-vps 'gunzip | docker load'
   ```

3. Якщо змінювався `deploy/docker-compose.yml` — скопіювати:
   ```bash
   scp deploy/docker-compose.yml leo-vps:/opt/leo-smart/docker-compose.yml
   ```

4. Переключити тег і перезапустити **лише** застосунок (запам'ятати старий тег для відкату):
   ```bash
   ssh leo-vps 'cd /opt/leo-smart && grep APP_TAG .env && sed -i "s/^APP_TAG=.*/APP_TAG=<sha>/" .env && docker compose up -d'
   ```
   (`.env` — звичайний файл, не змонтований окремо, тому `sed -i` тут безпечний.)

5. Перевірка:
   ```bash
   ssh leo-vps 'docker ps --filter name=leo-smart-app'
   ```
   ```bash
   curl -s https://app.leoluxe.pl/api/health
   ```
   Очікування: `(healthy)` і `{"status":"ok",…"database":"ok"}`.

**Відкат:** у кроці 4 повернути попередній `APP_TAG` і `docker compose up -d`. Старі образи прибирати вручну (`docker image ls leo-smart`, `docker image rm leo-smart:<старий>`), лишаючи 2–3 останні.

## Змінити Caddyfile (обережно: спільний з n8n)

Caddyfile змонтований у контейнер **як окремий файл** — `sed -i` і редактори, що замінюють файл, створюють новий inode, і контейнер бачить стару версію. Тому пишемо «на місці» через `cat >`.

1. Змінити `deploy/caddy/Caddyfile` у репозиторії, закомітити.
2. На VPS — бекап, запис, перевірка, reload (validate з автоматичним відкатом):
   ```bash
   ssh leo-vps 'set -e; cd /opt/n8n/caddy; cp -p Caddyfile Caddyfile.bak-$(date +%F); cat > Caddyfile; docker exec n8n-caddy-1 cat /etc/caddy/Caddyfile | cmp - Caddyfile; if docker exec n8n-caddy-1 caddy validate --config /etc/caddy/Caddyfile; then docker exec n8n-caddy-1 caddy reload --config /etc/caddy/Caddyfile; else cat Caddyfile.bak-$(date +%F) > Caddyfile; echo "INVALID, відкат"; exit 1; fi' < deploy/caddy/Caddyfile
   ```
3. Перевірити n8n (обов'язково) і застосунок:
   ```bash
   curl -s -o /dev/null -w "%{http_code}\n" https://n8n-automation-hub.duckdns.org/
   ```
   ```bash
   curl -s -o /dev/null -w "%{http_code}\n" https://n8n-automation-hub.duckdns.org/cf-media/fonts/Jost-VariableFont_wght.ttf
   ```
   ```bash
   curl -s https://app.leoluxe.pl/api/health
   ```

**Відкат:** `cat Caddyfile.bak-ДАТА > Caddyfile && docker exec n8n-caddy-1 caddy reload --config /etc/caddy/Caddyfile`.

Попередження `Caddyfile input is not formatted` при reload — лише про відступи (пробіли замість табів), на роботу не впливає.

## Повністю прибрати застосунок з VPS (аварійно)

```bash
ssh leo-vps 'cd /opt/leo-smart && docker compose down'
```
Caddy тоді віддає 502 на `leoluxe.pl` / `app`, n8n не зачеплено. Щоб прибрати й домени з Caddy — відкат Caddyfile до `Caddyfile.bak-2026-12-10`.

## Що відомо й відкладено

- Застосунок у мережі `n8n_default` «бачить» postgres n8n на рівні мережі (postgres захищений паролем). Окрема мережа `edge` + Caddy в окремому compose — у нічному вікні разом із reboot VPS.
- `SUPABASE_SECRET_KEY` на VPS той самий, що локально; окремий ключ для VPS — за рішенням Євгена.
- GHCR / GitHub Actions — коли з'явиться CI (не R0).
