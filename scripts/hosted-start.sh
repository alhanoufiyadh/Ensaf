#!/bin/sh
set -eu
root=/var/lib/ensaf
if [ "${DATABASE_URL:-}" != "file:$root/ensaf.db" ] || [ "${UPLOAD_DIR:-}" != "$root/uploads" ] ||
   [ "${ENSAF_HOSTED:-}" != true ]; then
  echo "Hosted deployment requires its configured persistent data paths and hosted mode." >&2
  exit 1
fi
if [ ! -s "$root/ensaf.db" ] || [ ! -w "$root/ensaf.db" ] || [ ! -w "$root" ] ||
   [ ! -d "$root/uploads" ] || [ ! -w "$root/uploads" ]; then
  echo "Import the validated database and attachments onto the mounted disk and grant UID 1000 write access." >&2
  exit 1
fi
if [ ! -f "$root/.ensaf-persistent" ] || [ "$(sqlite3 -readonly "$root/ensaf.db" 'PRAGMA quick_check;')" != ok ]; then
  echo "Persistent storage marker missing or SQLite integrity check failed." >&2
  exit 1
fi
./node_modules/.bin/prisma migrate deploy
exec ./node_modules/.bin/next start -H 0.0.0.0 -p "${PORT:-3000}"
