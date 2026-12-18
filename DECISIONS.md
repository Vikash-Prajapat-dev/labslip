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
