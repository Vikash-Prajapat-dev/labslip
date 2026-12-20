# LabSlip

**Right sample. Right patient. Right report.**

**[Try the live demo](https://labslip.vercel.app)** (invented data only; do not enter real patient details)

Free, open-source lab order, sample and report tracker for small hospitals and collection centres. It runs on one PC in the lab, works without internet, and speaks English and Hindi.

![CI](https://github.com/Vikash-Prajapat-dev/labslip/actions/workflows/ci.yml/badge.svg)

**Status:** feature complete and tested by its automated tests. Not yet tried in a real lab, and there is [one open issue](DECISIONS.md#known-issue-open).

## What it does

- Typed test orders with patient search, panels and priority
- A barcode label for every tube, and sample tracking from collection to rejection reasons
- Result worklists with Low, High and Critical flags by age and sex, and a check against the last result
- Pathologist verification; unverified results never print
- Corrections as new versions with a reason, never overwritten
- A4 report with signatures and a QR code to check it is genuine
- Turnaround, workload and rejected-sample reports, CSV export, audit log
- Daily encrypted backups and automatic removal of old patient details

It does not connect to analysers, send reports by message, or carry any accreditation.

## Why

A one-year audit of 67,438 routine blood samples in an Indian tertiary-care laboratory found a 1.4% error rate, including 112 transcription errors, 69 illegible requisitions and 44 patient identification errors ([Goswami et al. 2010, summarised by Westgard QC](https://westgard.com/blog/error-rates-in-an-indian-clinical-laboratory.html)). That is one large laboratory in 2008 to 2009; small labs may differ.

## Install in a lab

Needs Docker and Git. Follow the **[admin guide](ADMIN_GUIDE.md)**: it covers setup, first login, printers, backups and restore.

**The reference ranges that come with LabSlip are samples. A lab must check them before use.**

## Develop

Needs Node.js 20 or newer and Docker.

```sh
cp .env.example .env      # then change every "change-me"; set SEED_PASSWORD
npm install
docker compose up -d db
npm run db:deploy
npm run db:seed           # demo lab, 60 tests, 5 users, 40 sample orders
npm run dev               # http://localhost:3004
```

| Check | Command |
| --- | --- |
| Types | `npm run typecheck` |
| Unit and API role tests | `npm test` |
| Browser tests, with the app running | `npx playwright install chromium`, then `npm run test:e2e` |

The browser tests create invented patients and orders, so never run them against a real lab.

Next.js 15, TypeScript, Tailwind and shadcn/ui, Prisma with PostgreSQL 16, Auth.js, next-intl, Zod, Vitest, Playwright. [Spec](Spec.md) · [Decisions](DECISIONS.md)

## Public demo

`DEMO_MODE=true` gives one-tap logins, a sample-data banner and a nightly reset ([vercel.json](vercel.json)). Set `AUTH_SECRET`, `DATABASE_URL`, `SEED_PASSWORD` and `CRON_SECRET`, and run the migrations and seed against the empty database **with `DEMO_MODE=true`**, or the reset will refuse to run. Never turn it on for a real lab.

## Licence

[MIT](LICENSE)
