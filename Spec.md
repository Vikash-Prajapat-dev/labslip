# LabSlip: Lab Order and Report Tracker Spec

Dec 13, 2026 · @Vikash

LabSlip is a free, open-source lab workflow for small hospitals and collection centres: typed test orders, barcode sample labels, result entry with reference ranges, and a printed report, so no sample is mislabelled and no result is retyped.

## Build it in VS Code with Claude Code

Save this doc as `SPEC.md` in an empty folder, open the folder in VS Code, and paste the master prompt into Claude Code. Then paste the phase prompts one at a time.

### One-time setup (about 20 minutes)

1. Install **Node.js 20 LTS** or newer, **Git**, and **Docker Desktop** (on Windows, turn on WSL 2 when Docker asks).
2. Create an empty folder called `labslip` and open it in VS Code.
3. Open the Export menu under this doc's title, choose Markdown, move the file into the folder and rename it `SPEC.md`.
4. Open Claude Code in VS Code (Claude icon in the sidebar, or Ctrl+Esc / Cmd+Esc).
5. Paste the **master prompt** and approve file edits and commands after reading them.
6. After each phase run `docker compose up -d`, open http://localhost:3004 and click around before the next phase.
7. Create an empty GitHub repo `labslip` and ask Claude Code to push to it. You need this for Vercel.

### Master prompt (paste first)

```
You are building LabSlip, a free open-source lab order, sample and report
tracker for small Indian hospitals and collection centres. The complete
spec is in SPEC.md in this folder. Read all of SPEC.md before writing code.

Rules for the whole project:
- Use exactly the tech stack in SPEC.md (Next.js 15 App Router + TypeScript,
  Tailwind + shadcn/ui, Prisma + PostgreSQL 16, Auth.js credentials,
  next-intl en/hi, Zod, Vitest, Playwright, Docker Compose). No paid services.
- The app runs on port 3004.
- A result is never overwritten: a correction creates a new version and
  keeps the old one, with the reason.
- Flag abnormal values from reference ranges by age and sex.
- Work in the phases in SPEC.md "Build phases". Do only Phase 1 now, then
  stop and tell me how to run and check it.
- Commit to git after each phase.
- Every API route checks the user's role on the server.
- Keep DECISIONS.md: when the spec is unclear, choose the simplest option,
  write it down, continue. Ask me only if a choice changes what the product does.

Start Phase 1 now.
```

### Phase prompts (one at a time)

```
Phase 2: Do Phase 2 from SPEC.md (auth, roles, test catalogue with units and
reference ranges, CSV import). Add tests for role checks. Stop and tell me
how to check it.
```

```
Phase 3: Do Phase 3 from SPEC.md (patients, test orders, sample collection,
accession numbers, barcode labels). Write the Vitest tests for accession
numbering and the sample status moves first, then make them pass.
```

```
Phase 4: Do Phase 4 from SPEC.md (result entry worklists, reference-range
flags, delta checks, verification, versioned corrections).
```

```
Phase 5: Do Phase 5 from SPEC.md (printable report, rejected-sample log,
turnaround time reports, CSV export, audit log, backups, retention).
```

```
Phase 6: Do Phase 6 from SPEC.md (landing page at /, demo mode for Vercel,
Hindi translations, PWA).
```

```
Phase 7: Do Phase 7 from SPEC.md (Playwright tests, GitHub Actions CI, README,
ADMIN_GUIDE.md, seed data). Run all tests, fix failures, then give me a
checklist to test by hand before showing it to a lab.
```

Phase 8: Do Phase 8 from SPEC.md (check the latest code is pushed to my public
GitHub repo, deploy the landing page on Vercel and give me a public link, use
neon.tech if the demo needs a database, no email in the landing page footer,
and a humanised, interactive LinkedIn post saved to Notepad). Ask me before
using my accounts. Then tell me what is still pending.

### If something goes wrong

- Paste the exact error into Claude Code and say "fix this".
- If Docker will not start on Windows, ask: "set up the project to run without Docker using a local PostgreSQL install".
- If a session gets slow, start a new one: "Read SPEC.md and DECISIONS.md, check git log, and continue from the next unfinished phase".

## Publish the landing page on Vercel

The landing page lives at `/` in the same Next.js project. Vercel hosts it free. Real patient data never goes to Vercel: the public site runs in demo mode with invented data.

1. Push the code to GitHub (setup step 7).
2. On vercel.com sign in with GitHub, click **Add New > Project**, import the `labslip` repo.
3. Framework preset: Next.js (auto-detected). Keep default build settings.
4. Add environment variables `DEMO_MODE=true`, `AUTH_SECRET` (random 32 characters) and `DATABASE_URL` from a free Neon or Supabase Postgres. Run `npx prisma migrate deploy` and the seed once from your PC against that database.
5. Click **Deploy**. In about two minutes you get `labslip.vercel.app`.
6. Put the link in the GitHub repo description, README, resume and LinkedIn.
7. Every push to main redeploys automatically.

Demo mode rules: banner "Demo with sample data, do not enter real patient details"; nightly database reset; invented patient names only.

## Principles and tech stack

- **Free and self-hosted:** MIT licence, one `docker compose up -d`, runs on a 2 GB RAM PC.
- **Works without internet** on the lab LAN.
- **Results are never overwritten:** corrections are new versions with a reason.
- **Hindi and English** reports and screens.
- **Privacy by design:** minimum data, role-based access, audit log, encrypted backups.

| Layer | Choice |
| --- | --- |
| Frontend | Next.js 15 (App Router) + TypeScript (strict) + Tailwind CSS + shadcn/ui |
| Backend | Route handlers and server actions; Zod validation |
| Database | PostgreSQL 16 via Prisma |
| Auth | Auth.js credentials (phone + password, bcrypt), roles on User |
| Barcodes | `bwip-js` (Code 128 labels), printed from the browser |
| Reports | HTML print CSS (A4), plus PDF through the browser |
| i18n | next-intl (en, hi) |
| Tests | Vitest, Playwright |
| Packaging | Dockerfile + docker-compose.yml: app, postgres, backup |
| Landing + demo | Vercel + Neon free Postgres |

| Env variable | Example | Purpose |
| --- | --- | --- |
| DATABASE\_URL | postgresql://labslip:change-me@db:5432/labslip | Database |
| AUTH\_SECRET | (random 32 bytes) | Session signing |
| APP\_URL | http://192.168.1.10:3004 | Links and QR codes on reports |
| DEMO\_MODE | false | true on Vercel |
| RETENTION\_DAYS | 365 | Days before patient name and phone are anonymised |
| BACKUP\_PASSPHRASE | (strong passphrase) | Encrypts nightly backups |

## Product spec

### 1. Problem and evidence

- A one-year audit of 67,438 routine blood samples in a tertiary-care laboratory in India found errors in 954 samples, a 1.4% total error rate. Pre-analytical errors were 736 of those (about 1.1% of samples) and post-analytical errors 143 (about 0.2%) (Goswami et al., Clin Chem Lab Med 2010; summarised by [Westgard QC](https://westgard.com/blog/error-rates-in-an-indian-clinical-laboratory.html)).
- Among the post-analytical errors, 112 were transcription errors. Among the pre-analytical ones, 69 were illegible handwriting on requisitions and 44 were incorrect patient identification. These are exactly the errors typed orders, printed labels and direct result entry remove.
- The study is from one large laboratory in 2008 to 2009, so rates in small labs may differ.
- **The gap:** small hospital labs and collection centres usually work from paper requisition slips and handwritten reports, and have no free tool for sample tracking and verified reports.

### 2. Users

| Role | What they do |
| --- | --- |
| Front desk (DESK) | Registers patient, enters test orders, prints sample labels and collection receipt |
| Phlebotomist (COLLECTOR) | Scans labels, marks sample collected or rejected with reason |
| Technician (TECH) | Enters results on worklists |
| Pathologist (VERIFIER) | Verifies and signs reports, approves corrections |
| Admin (ADMIN) | Test catalogue, reference ranges, users, report header |

### 3. Features

**MVP**

- Test catalogue: test, department (haematology, biochemistry, serology, microbiology, urine), sample type, unit, reference ranges by age band and sex, critical limits, price (optional), panels (for example Lipid profile).
- Order entry: patient search by phone, pick tests or panels, referring doctor, priority (routine, urgent).
- Accession number per day (`LS-261213-0042`) and Code 128 barcode labels per tube, printable on 50 x 25 mm label printers or A4 sheets.
- Sample tracking: ORDERED, COLLECTED, RECEIVED, IN\_PROCESS, RESULTED, VERIFIED, DELIVERED, or REJECTED with reason (haemolysed, insufficient, wrong tube, unlabelled, clotted).
- Result entry worklists by department; auto flags Low, High, Critical against reference range; delta check against the patient's previous result.
- Verification step by the pathologist; unverified results never print.
- Report: header with lab details and registration number, patient, sample time, results with units, ranges and flags, comments, signature block, QR code to verify the report on the server.
- Corrections create version 2 with a reason; reports show "Corrected report".
- Reports: turnaround time per test, rejected samples log with reasons, daily workload, CSV export.

**Later (v2+, do not build now)**

- Analyser interfacing (ASTM/HL7), WhatsApp report delivery, outsourced-lab tracking, QC charts (Levey-Jennings).

### 4. Data model

| Table | Fields |
| --- | --- |
| Lab | id, name, address, registration\_no, report\_footer, logo\_url, settings JSON |
| User | id, name, phone (unique), password\_hash, role (ADMIN, DESK, COLLECTOR, TECH, VERIFIER), signature\_url?, active |
| Patient | id, name, phone, age\_years, age\_months?, sex, address?, anonymised, created\_at |
| Test | id, code, name, department, sample\_type, unit, decimals, method?, price\_paise?, active |
| ReferenceRange | id, test\_id, sex (M, F, ANY), age\_min\_days, age\_max\_days, low, high, critical\_low?, critical\_high?, text? |
| Panel / PanelTest | id, name / panel\_id, test\_id |
| Order | id, accession\_no (unique), patient\_id, referring\_doctor?, priority, status, created\_by, created\_at |
| Sample | id, order\_id, barcode (unique), sample\_type, status, collected\_at?, collected\_by?, received\_at?, reject\_reason? |
| OrderTest | id, order\_id, test\_id, sample\_id, status |
| Result | id, order\_test\_id, version, value\_text, value\_num?, flag (NORMAL, LOW, HIGH, CRITICAL), entered\_by, entered\_at, verified\_by?, verified\_at?, correction\_reason? |
| AuditLog | id, actor\_user\_id, action, entity, entity\_id, at, ip, meta JSON |

Rules:

- Accession numbers are assigned in a transaction and never reused.
- Results are append-only. The current result is the highest version.
- Allowed status moves are enforced in `src/lib/workflow.ts` and unit tested. Anything else is refused.
- A report prints only when every test in it is VERIFIED.

### 5. Architecture

One Next.js app. Pure functions in `src/lib/flags.ts` (reference-range selection and flagging), `src/lib/workflow.ts` (status moves) and `src/lib/accession.ts`. Worklists poll every 10 seconds. A nightly job anonymises old patient data and takes an encrypted `pg_dump`.

### 6. Screens

1. Login with language toggle.
2. New order: patient search, test picker, label print.
3. Collection list: scan barcode, collect or reject.
4. Worklists by department with fast keyboard entry and flags.
5. Verification queue with delta and critical alerts.
6. Report preview and print; corrected report history.
7. Rejected samples and turnaround reports; CSV export.
8. Admin: catalogue, ranges, panels, users, report header and signature.

### 7. APIs (JSON, Zod-validated)

| Method and path | Purpose | Who |
| --- | --- | --- |
| POST /api/auth/\[...nextauth\] | Log in / out | public |
| GET, POST, PATCH /api/tests, /api/panels | Catalogue | read: all; write: ADMIN |
| POST /api/orders | Create order and samples | DESK, ADMIN |
| POST /api/samples/:barcode/(collect, receive, reject) | Sample steps | COLLECTOR, TECH |
| GET /api/worklist?department | Pending tests | TECH |
| POST /api/results | Enter or correct result | TECH, VERIFIER |
| POST /api/results/:id/verify | Verify | VERIFIER |
| GET /api/reports/:accession | Report data | DESK, VERIFIER |
| GET /api/verify/:code | Public report check (shows only validity and date) | public |
| GET /api/reports/tat?from&to, /api/export/results.csv | Reports and export | ADMIN, VERIFIER |

Errors return `{ error: { code, message } }` with HTTP 400, 401, 403, 404, 409 or 429.

### 8. Security and privacy

- Personal data: name, phone, age, sex. Test results are sensitive health data, so access is limited by role and every view of a report is audit logged.
- Under India's Digital Personal Data Protection Act 2023 the lab is the data fiduciary. LabSlip supports it with a consent notice at registration, minimum data, auto-anonymisation after RETENTION\_DAYS, per-patient export and delete, and an audit log.
- The public verification page shows no result values.
- bcrypt cost 12, httpOnly secure cookies, server-side role checks, rate limits on public routes, security headers.
- Nightly encrypted backup kept 14 days.

### 9. Deployment

- **Lab PC:** Docker Desktop or Ubuntu, 2 GB RAM. `git clone`, `cp .env.example .env`, `docker compose up -d`, `docker compose exec app npx prisma db seed`. Open `http://<server-ip>:3004`.
- **Landing page and demo:** Vercel with `DEMO_MODE=true`.
- **Seed:** demo lab, 60 common tests with ranges (CBC, LFT, KFT, lipid, sugar, thyroid, urine), 5 users, 40 sample orders.

### 10. Testing and acceptance

- Unit: range selection by age and sex, flags at the boundaries, critical limits, delta check, status moves, accession numbering across midnight.
- API: every route for each role.
- End to end (Playwright): order, collect, enter, verify, print; reject a sample; correct a verified result and see version 2.
- **Done means:** all tests pass in CI, clean `docker compose up -d`, unverified results cannot print, screens work in Hindi, Lighthouse 90+ on the landing page.

### 11. Landing page (at `/`)

- **Hero:** "Right sample. Right patient. Right report." Sub: "Free lab order and report tracker for small hospitals and collection centres." Buttons: Try the live demo, Install free. Visual: a barcode label and a report with a High flag.
- **The problem:** the 1.4% error audit with the source link, split into labelling and transcription mistakes.
- **How it works:** order and label, collect and scan, enter and verify, print.
- **Features grid:** barcode labels, reference-range flags, delta checks, versioned corrections, rejected-sample log, Hindi + English reports.
- **For whom:** small hospital labs, collection centres, polyclinics.
- **Privacy:** "Your lab data stays on your computer."
- **Install:** 3 commands and a link to ADMIN\_GUIDE.md.
- **FAQ:** Is it free? Does it connect to analysers? Is it NABL ready? What label printer do I need?
- **Footer:** GitHub link, MIT licence, contact placeholder.
- **Design:** teal `#0F766E` and white, Inter / Noto Sans Devanagari, mobile-first.

### 12. Build phases

1. Scaffold, Prisma schema from section 4, Docker Compose, seed, health check.
2. Auth, roles, catalogue, ranges, panels, CSV import.
3. Patients, orders, samples, accession numbers, barcode labels with unit tests.
4. Worklists, flags, delta checks, verification, versioned corrections.
5. Report print, rejected-sample log, TAT reports, CSV, audit log, backups, retention.
6. Landing page, demo mode, Hindi translations, PWA.
7. Playwright tests, CI, README, ADMIN\_GUIDE.md, polish.
