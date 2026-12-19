#!/bin/sh
# Daily job: remove old patients' personal details, then take an encrypted backup.
# `backup.sh once` runs it now.
set -u
umask 077
DIR=/backups

case "${BACKUP_PASSPHRASE:-}" in
  "" | change-me) echo "Set BACKUP_PASSPHRASE in .env to a long passphrase of your own." >&2; exit 1 ;;
esac
# A small or missing number would wipe names that are still needed.
case "${RETENTION_DAYS:-}" in
  "" | *[!0-9]*) echo "RETENTION_DAYS must be a whole number." >&2; exit 1 ;;
esac
[ "$RETENTION_DAYS" -ge 30 ] || { echo "RETENTION_DAYS must be at least 30." >&2; exit 1; }

# Backups younger than this many minutes.
newer_than() { find "$DIR" -name 'labslip-*.dump.enc' -mmin "-$1"; }

run_once() {
  psql -q -v ON_ERROR_STOP=1 -v days="$RETENTION_DAYS" -f /scripts/anonymise.sql ||
    echo "Removing old personal details failed; taking the backup anyway." >&2

  file="$DIR/labslip-$(date +%Y%m%d-%H%M%S).dump.enc"
  # Old backups are deleted only after a new one is complete.
  pg_dump -Fc -f /tmp/dump &&
    openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -in /tmp/dump -out "$file.part" -pass env:BACKUP_PASSPHRASE &&
    mv "$file.part" "$file" &&
    find "$DIR" -name 'labslip-*.dump.enc' -mtime +13 -delete &&
    echo "Backup written: $file"
  status=$?
  rm -f /tmp/dump "$file.part"
  return $status
}

if [ "${1:-}" = "once" ]; then
  run_once
  exit
fi

# Lab PCs are often off at night, so also run whenever the last backup is over a day old.
while true; do
  if [ -z "$(newer_than 1440)" ] || { [ "$(date +%H)" = "02" ] && [ -z "$(newer_than 720)" ]; }; then
    run_once || echo "Backup failed." >&2
  fi
  sleep 3600
done
