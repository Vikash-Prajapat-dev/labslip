#!/bin/sh
# Restores a backup into a NEW database, so the live one is never touched.
# Usage: restore.sh <file in /backups> <new database name>
set -eu
[ $# -eq 2 ] || { echo "Usage: restore.sh <backup file name> <new database name>" >&2; exit 1; }
umask 077
trap 'rm -f /tmp/restore' EXIT
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "/backups/$1" -out /tmp/restore -pass env:BACKUP_PASSPHRASE
createdb "$2"
pg_restore --no-owner --exit-on-error -d "$2" /tmp/restore
echo "Restored $1 into database $2"
