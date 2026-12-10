# Leo Smart — образ нічного бекапу бази Supabase.
#
# Що всередині: pg_dump 17 (з офіційного образу postgres), age 1.4, rclone, curl, bash.
# Образ не працює постійно: systemd timer на VPS запускає його раз на добу (`docker run --rm`).
# Збирається на Mac (deploy/backup/build.sh) під linux/amd64, на VPS не збирається.
#
# Секретів в образі НЕМАЄ: пароль бази, токен Telegram і токен Google Drive
# передаються під час запуску з /opt/leo-backup на сервері.

# pg_dump має бути НЕ старішим за сервер (Supabase = PostgreSQL 17).
# Alpine 3.25 має age 1.4.0 (потрібен для постквантового ключа age1pq…) і rclone 1.76.
FROM postgres:17-alpine3.25

RUN apk add --no-cache bash age rclone curl ca-certificates tzdata \
 && age --version && rclone version | head -1 && pg_dump --version

# Час у назвах файлів і повідомленнях — польський
ENV TZ=Europe/Warsaw \
    RCLONE_CONFIG=/config/rclone/rclone.conf \
    XDG_CACHE_HOME=/work/.cache

COPY backup.sh /usr/local/bin/leo-backup
RUN chmod 755 /usr/local/bin/leo-backup

ENTRYPOINT ["/usr/local/bin/leo-backup"]
CMD ["backup"]
