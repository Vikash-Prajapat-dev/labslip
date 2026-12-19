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
