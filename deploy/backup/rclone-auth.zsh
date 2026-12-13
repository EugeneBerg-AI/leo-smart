#!/bin/zsh
# Leo Smart R0.5 — вхід rclone у Google Drive через ВЛАСНИЙ OAuth-клієнт (scope drive.file)
# і запис конфігурації на VPS. Client ID/secret і токен вводяться/перехоплюються приховано
# й ідуть на VPS через stdin ssh — на екран не виводяться.
set -euo pipefail
trap 'echo "❌ Помилка в рядку $LINENO — на VPS нічого не записано. Напишіть Claude."' ERR
export PATH="/usr/local/bin:$PATH"

echo "Leo Smart: вхід rclone у Google Drive ($(rclone version | head -1))"
echo
read -rs "CID?Client ID з Bitwarden (не відображається), Enter: "; echo
read -rs "CSEC?Client secret з Bitwarden (не відображається), Enter: "; echo
[[ "$CID" == *.apps.googleusercontent.com ]] || { echo "❌ Client ID має закінчуватися на .apps.googleusercontent.com"; exit 1; }
[[ -n "$CSEC" ]] || { echo "❌ Порожній Client secret"; exit 1; }

# Налаштування для rclone authorize: власний клієнт + scope drive.file (base64 без '=')
BLOB=$(printf '{"client_id":"%s","client_secret":"%s","scope":"drive.file"}' "$CID" "$CSEC" | base64 | tr -d '=\n')

echo "Зараз відкриється браузер. Увійдіть у свій Google-акаунт."
echo "Якщо Google напише «Google hasn't verified this app» — це ваш власний застосунок:"
echo "  Advanced → Go to Leo Smart Backup (unsafe) → Continue."
echo "Доступ має бути лише до файлів, які ви використовуєте з цим застосунком."
echo "Після «Success!» у браузері поверніться сюди."
echo

OUT=$(rclone authorize "drive" "$BLOB" 2>&1)
unset BLOB
# Текст між «--->» і «<---End paste»: або JSON токена, або base64-блок {"token":"..."} (нові rclone)
TOKEN=$(printf '%s' "$OUT" | python3 -I -c '
import sys, re, json, base64
out = sys.stdin.read()
m = re.search(r"--->\s*(.*?)\s*<---End paste", out, re.S)
if not m: sys.exit(0)
v = m.group(1).strip()
if not v.startswith("{"):
    d = json.loads(base64.b64decode(v + "=" * (-len(v) % 4)))
    v = d.get("token", "")
t = json.loads(v)
if "access_token" in t and "refresh_token" in t: print(json.dumps(t, separators=(",", ":")))
' || true)
unset OUT
if [[ -z "$TOKEN" ]]; then echo "❌ Токен не отримано (вхід скасовано?). На VPS нічого не записано."; exit 1; fi
echo "✅ Токен отримано (${#TOKEN} символів, на екран не виводиться)."

# На VPS: три рядки через stdin (client_id, client_secret, token) → rclone.conf
printf '%s\n%s\n%s\n' "$CID" "$CSEC" "$TOKEN" | ssh leo-vps 'set -e; umask 077; install -d -m 700 /opt/leo-backup/rclone; f=/opt/leo-backup/rclone/rclone.conf; if [ -e "$f" ]; then cp -p "$f" "$f.bak-$(date +%F-%H%M)"; fi; read -r cid; read -r csec; read -r tok; printf "[gdrive]\ntype = drive\nclient_id = %s\nclient_secret = %s\nscope = drive.file\ntoken = %s\n" "$cid" "$csec" "$tok" > "$f"; chmod 600 "$f"; ls -l "$f"; grep -o "^[a-z_]* =" "$f"'
unset TOKEN CID CSEC
echo "Готово. Вкладку можна закрити."
