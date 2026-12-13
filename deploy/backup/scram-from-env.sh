#!/bin/bash
# На VPS: рахує SCRAM-хеш із PGPASSWORD у /opt/leo-backup/.env (новий salt), друкує лише хеш.
set -euo pipefail
PW=$(grep '^PGPASSWORD=' /opt/leo-backup/.env | cut -d= -f2-) python3 - <<'PY'
import base64, hashlib, hmac, os
pw = os.environ["PW"].encode(); salt = os.urandom(16); it = 4096
s = hashlib.pbkdf2_hmac("sha256", pw, salt, it)
ck = hmac.new(s, b"Client Key", "sha256").digest()
b = lambda x: base64.b64encode(x).decode()
print(f"SCRAM-SHA-256${it}:{b(salt)}${b(hashlib.sha256(ck).digest())}:{b(hmac.new(s, b'Server Key', 'sha256').digest())}")
PY
