# LabSlip

Free, open-source lab order, sample and report tracker for small hospitals and collection centres.

**Status:** Phase 6 of 7 (orders, barcode labels, results, verification, printed reports, statistics, audit log, backups, landing page, demo mode, Hindi, installable app). Not ready for real patients.

## Backups

Encrypted backups are written to `backups/` daily and kept 14 days. Copy them to another disk, and keep `BACKUP_PASSPHRASE` somewhere safe: without it they cannot be opened.

```sh
docker compose run --rm backup once                                                  # back up now
docker compose run --rm --entrypoint sh backup /scripts/restore.sh <file> restored   # into a new database
```

## Run

Needs Docker Desktop.

```sh
cp .env.example .env      # then change every "change-me"
docker compose up -d --build
docker compose exec app npx prisma db seed
```

Open http://localhost:3004. Health check: http://localhost:3004/api/health

## Develop

```sh
npm install
docker compose up -d db
npm run db:deploy
npm run db:seed
npm run dev
```

Checks: `npm run typecheck`, `npm test`, `npm run test:e2e` (with the app running).

The seeded reference ranges are demo values only. A lab must verify them before use.

MIT licence.
