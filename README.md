# LabSlip

Free, open-source lab order, sample and report tracker for small hospitals and collection centres.

**Status:** Phase 4 of 7 (catalogue, orders, barcode labels, result entry, flags, verification, corrections). No printed reports yet. Not ready for real patients.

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
