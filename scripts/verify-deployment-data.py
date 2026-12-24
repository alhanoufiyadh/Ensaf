"""Verify a staged Ensaf database and private uploads without exposing records."""
import argparse
import json
from pathlib import Path
import re
import sqlite3

parser = argparse.ArgumentParser()
parser.add_argument("database", type=Path)
parser.add_argument("uploads", type=Path)
args = parser.parse_args()
with sqlite3.connect(args.database.resolve(strict=True).as_uri() + "?mode=ro", uri=True) as db:
    integrity_ok = db.execute("PRAGMA quick_check").fetchall() == [("ok",)]
    relations_ok = db.execute("PRAGMA foreign_key_check").fetchone() is None
    users = db.execute('SELECT count(*) FROM "User"').fetchone()[0]
    complaints = db.execute('SELECT count(*) FROM "Complaint"').fetchone()[0]
    rows = db.execute('SELECT "storedName", "sizeBytes" FROM "Attachment"').fetchall()
root = args.uploads.resolve(strict=True)
missing = mismatched = 0
for name, size in rows:
    if not re.fullmatch(r"[0-9a-f-]{36}\.[a-z]{3,4}", name):
        mismatched += 1
        continue
    file = root / name
    if not file.is_file() or file.is_symlink():
        missing += 1
    elif file.stat().st_size != size:
        mismatched += 1
print(json.dumps(dict(integrity_ok=integrity_ok, foreign_keys_ok=relations_ok,
    users=users, complaints=complaints, attachment_records=len(rows), missing=missing, size_mismatches=mismatched)))
raise SystemExit(0 if integrity_ok and relations_ok and not missing and not mismatched else 1)
