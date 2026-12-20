# Decisions

Choices made where SPEC.md was silent or unclear. Newest phase last.

## Phase 1

### Stack
- npm, Node 24 LTS in Docker, so its npm reads the same lock file (Node 20 or newer on the PC).
- Next.js 15.5, Prisma 6, Tailwind 4, next-intl 4. The language is stored in a cookie, not the URL.
- Auth.js is added in Phase 2, with the login it serves.
- Fonts are the ones on the PC (Inter and Noto Sans Devanagari if installed), so nothing is downloaded at run time.

### Data model additions and choices
- `Result` rows are protected by a database trigger: no deletes, and no edits except adding the verifier once. Version 2 and later must have a correction reason.
- `Result` also stores `unit`, `ref_text` and `comment`. The unit and range are copied so that editing the catalogue never changes an old report.
- `Result.flag` is empty (not NORMAL) when no reference range applies.
- `Patient.age_recorded_at` is stored so age can be worked out correctly on later visits.
- Patient sex is M, F or O (other). O matches only ranges marked ANY.
- `Patient.phone` is not unique (families share phones) and may be empty after anonymisation.
- Order, sample and order-test share one status list.
- "Delete a patient" (privacy request, Phase 5) will mean anonymise: results are never removed.

### Ranges
- Ages are stored in days: 1 year = 365 days, inclusive bands. Adult = 18 years and over.
- Seeded ranges are typical textbook values **for demo only**. Each lab must check them against its own methods.
- Some tests have adult ranges only. A child's value for those gets no flag.

### Seed
- The 40 sample orders stop at or before IN_PROCESS (or REJECTED). Results are added to the seed in Phase 4, when flagging exists.
- Demo users have phones 9000000001 to 9000000005. Their password comes from `SEED_PASSWORD`, or is random and printed once. There is no fixed default password.
- `SEED_SAMPLE_DATA=false` skips sample patients and orders on a real lab PC.
- Running the seed again adds only what is missing and never overwrites edits.

### Running
- `GET /api/health` is public (Docker uses it) and returns no data. All other API routes will check the role.
- The database port is open to this PC only (127.0.0.1).
- The app applies database migrations when it starts.
- The `backup` container arrives with backups in Phase 5.

## Phase 2

### Login and roles
- Sessions last 12 hours. The user is re-read from the database on every request, so a role change, deactivation or password reset applies at once (`session_version` column).
- Five wrong passwords lock that phone number for 15 minutes. This also lets someone on the LAN lock a colleague out for that long. The counter is in memory and clears on restart.
- Passwords are 8 to 72 characters. Only an admin creates users and resets passwords; there is no self sign-up.
- Users are deactivated, never deleted. An admin cannot deactivate or demote their own account.
- API changes from another website's page are refused (Origin check, plus SameSite cookies).
- The app is usually on plain http on the LAN, so passwords cross the LAN unencrypted. HTTPS needs a certificate on the lab PC and is not set up.

### Catalogue
- "Age from" is included and "below age" is not, so `18y` can end one band and start the next. An empty "below age" means no upper limit.
- Two ranges of one test may not cover the same sex and age. `ANY` counts as both sexes.
- Saving a test's ranges replaces them all. Old results keep their own copy.
- Tests are switched off, not deleted. Panels can be edited but not deleted.
- CSV import: one row per range, all or nothing, checked before saving. Columns missing from the file leave existing values as they are. A test with no range data in the file keeps its ranges; an empty cell in a column that is present clears that value.
- The report header and signature screen comes with reports (Phase 5).
- Catalogue and user changes are written to the audit log from Phase 5.

### Screens
- Validation messages from the server are in English; screen labels are in English and Hindi. Phase 6 reviews the Hindi.

## Phase 3

### Numbers and barcodes
- The accession day is the Indian date. A counter table hands out numbers inside the order's transaction; a number is never reused.
- A tube's barcode holds digits only: the accession digits plus a two-digit tube number (`261213004201`). It prints wider bars than `LS-261213-0042-1` would, so it scans better on a 50 x 25 mm label. The label shows the accession number as text.
- One tube per sample type per order.

### Sample steps
- Collect, receive and reject are for COLLECTOR and TECH only, as in the spec. ADMIN cannot do them.
- A sample can be rejected from ORDERED, COLLECTED, RECEIVED or IN_PROCESS, not after results are entered.
- **Added: "Collect again".** After a rejection the same tests move to a new tube with a new barcode. The rejected tube stays for the rejected-sample log.
- An order shows REJECTED while any test waits for recollection, otherwise the status of its slowest test.

### Patients and orders
- Patient search is by the full 10-digit phone number only.
- A new patient needs a ticked consent box; this is written to the audit log.
- Age is worked out from the age given and the date it was recorded. The desk can enter a new age for a returning patient.
- Orders cannot be edited or cancelled yet.
- The collection receipt shows a total only when every test has a price.

## Phase 4

### Flags
- **Added: an "Abnormal" flag** for a text result that is not the expected one (for example HBsAg "Reactive"). The spec's four flags had no honest name for it.
- A value equal to a limit counts as inside it, for both normal and critical limits.
- Age is taken on the day the sample was collected.
- A test with numeric limits, or with a unit and no expected text, accepts only numbers (`12.5`, `<0.01`, `>1000`), so a typo cannot be saved unflagged. Commas are refused.
- `<` and `>` results are flagged only when the flag is certain. With no applicable range there is no flag.
- Changing a test's ranges does not re-flag results already saved.

### Delta check
- An alert means the value moved more than **30%** since the same patient's last verified result, in the same unit, or a text result changed. One figure for every test (`DELTA_PERCENT` in `src/lib/flags.ts`). A pathologist should confirm it.
- "Same patient" means the same patient record, so the front desk should pick returning patients rather than add them again.

### Entry, verification and corrections
- Any change to a saved result, even before verification, is a new version with a reason.
- Entering a result takes a received test through IN_PROCESS to RESULTED in one step. A tube or order is "In process" while some of its tests have results and others do not.
- Two people cannot overwrite each other: a save names the version it replaces.
- A pathologist may enter and verify the same result (many labs have one).
- "Verify all without alerts" includes High and Low results. Critical, Abnormal and large-change results are verified one at a time.
- Once a sample has any result it cannot be rejected; correct the result instead.
- The pathologist corrects results from the order's Results page. There is no separate request-for-correction step.

### Other
- Dates and times are shown in Indian time whatever the server's clock is set to.
- The seed adds demo results to its own sample orders (phones starting `00000`), once.

## Phase 5

### Report
- A report exists only when every test in the order is verified. There are no partial reports.
- The desk and the pathologist open reports, as in the spec's API table. An admin cannot.
- Opening a ready report issues a numbered version and a random code if the results changed since the last one. Old versions can be viewed, not printed.
- "Corrected report" appears when a shown result replaced one that had already been verified; the earlier value and reason are printed.
- The report prints in the language the screen is set to.
- The QR code opens `APP_URL/check/<code>`, which says only "current" or "replaced" and the date. **`APP_URL` must be the lab PC's LAN address** or phones cannot open it.
- A test renamed in the catalogue shows its new name on old reports. Values, units, ranges and flags never change.
- "Mark delivered" sets the order to DELIVERED.
- Logo and signatures are PNG or JPEG under 200 KB, kept in the database so backups include them.

### Statistics and export
- Turnaround runs from sample collection to first verification.
- The results CSV has no names or phone numbers. Times in it are UTC (ISO 8601).

### Audit log
- Logins (and failed ones for real accounts), patient consent, orders, sample steps, result entry, correction and verification, report views and delivery, catalogue, user and lab changes, exports and anonymising.
- The database refuses to change or delete entries or issued reports.
- The address recorded can be faked by the caller, as there is no proxy in front.

### Privacy and backups
- "Delete" a patient means anonymise: name, phone and address go; age, sex and results stay. Free-text comments are not scrubbed.
- The `backup` container does the same after `RETENTION_DAYS` with no new order (at least 30), then writes an AES-256 encrypted dump to `./backups` and keeps 14 days.
- It runs at 2 am, or soon after start-up if the last backup is over a day old.
- Backups made before an anonymisation still hold the details for up to 14 days.
- Backups sit on the same PC as the database. **The lab must copy them elsewhere** to survive a disk failure.

## Phase 6

### Landing page
- `/` is the landing page on every install; staff use "Log in" (or open `/login`).
- The repository address comes from `REPO_URL`. Until it is set, the links show `OWNER/labslip`.
- "Contact placeholder" is "open an issue on GitHub". No email address.
- The install steps link to `ADMIN_GUIDE.md`, which Phase 7 writes.
- Inter and Noto Sans Devanagari are bundled, so no font is fetched from the internet.

### Demo mode (`DEMO_MODE=true`)
- One-tap logins for the five roles, using `SEED_PASSWORD`. No login lockout, since the password is public.
- Adding or editing users and editing the report header (and its pictures) are refused.
- The nightly reset (Vercel Cron, 2 am India time, needs `CRON_SECRET`) deletes everything and seeds again. It switches off the "never delete" triggers inside that one transaction.
- It runs only on a database that was empty when first seeded with `DEMO_MODE=true`, so turning demo mode on for a real lab cannot wipe it. It would still open one-tap logins: **never do that**.

### Hindi
- The API answers in English; screens translate the messages they show.
- Test names, units, tube labels and audit action names stay in English.

### PWA
- Installable only over https or on the lab PC itself (`localhost`): browsers do not allow it on a plain `http://` LAN address.
- Nothing is stored offline except a "server cannot be reached" page.

## Phase 7

- CI (`.github/workflows/ci.yml`) has two jobs: type check, unit and browser tests; and a clean Docker install with a backup and restore.
- A real lab seeds with `SEED_SAMPLE_DATA=false` and renames the five starting users; there is no separate first-admin wizard.
- Only an admin changes passwords. If none can log in, `prisma/reset-password.ts` is run on the server.
- Restore goes into a new database, then the two are swapped in one statement, so a failed restore changes nothing.

## Known issue (open)

- Now and then (about 3 in 100 page loads in the Docker build on a busy PC) the browser logs React error #418: the page it built did not match the one the server sent, so React draws it again. The page still shows. A click or typing in that first instant can be lost.
- Seen on several screens. Not reproduced with the development server, so the element is not yet known, nor whether the service worker plays a part.
- CI retries a failed browser test twice. Look at this again before relying on LabSlip in a lab.
