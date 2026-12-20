# LabSlip admin guide

For the person who sets up and looks after LabSlip in a lab.

## Before you use it with real patients

- **Check every reference range and critical limit.** The ones that come with LabSlip are samples. Flags are only as right as the ranges your pathologist approves.
- **Keep it inside the lab network.** It uses plain `http`, so never open port 3004 to the internet, and use a Wi-Fi network that patients and visitors cannot join.
- **Leave `DEMO_MODE=false`.** Demo mode lets anyone log in as admin with one tap.
- Run it beside your paper register for a few weeks and compare before you rely on it.

## What you need

- One PC that stays on during lab hours, with 2 GB of free RAM and Windows 10/11 or Ubuntu.
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows) or Docker Engine with Compose (Ubuntu), and [Git](https://git-scm.com).
- Internet for the first install and for updates. Daily use needs only the lab network.

## Install

1. Get the files:

   ```sh
   git clone https://github.com/Vikash-Prajapat-dev/labslip.git labslip
   cd labslip
   cp .env.example .env
   ```

2. Open `.env` in a text editor and set:

   | Setting | What to put |
   | --- | --- |
   | `POSTGRES_PASSWORD` | A long password, letters and digits only |
   | `AUTH_SECRET` | At least 32 random letters and digits |
   | `BACKUP_PASSPHRASE` | A long passphrase. **Write it down and keep it away from this PC** |
   | `APP_URL` | `http://<this PC's address>:3004`, for example `http://192.168.1.10:3004` |
   | `SEED_PASSWORD` | A first password of at least 8 characters |
   | `SEED_SAMPLE_DATA` | `false`, so no invented patients are created |

3. Start it, then create the first users and the test list:

   ```sh
   docker compose up -d
   docker compose exec app npx prisma db seed
   ```

   The first start takes several minutes. `docker compose ps` should then show `app` and `db` as healthy.

4. Open `http://localhost:3004` on this PC.

### Other computers

Open `http://<this PC's address>:3004` on them. Find the address with `ipconfig` (Windows) or `ip addr` (Ubuntu), and ask whoever manages your router to keep it fixed: it is printed in the QR code on every report. On Windows, allow Docker through the firewall for **private** networks. After changing `.env`, run `docker compose up -d` again.

Set the PC never to sleep, and Docker Desktop to start when you sign in.

## First login

The seed creates five users, all with your `SEED_PASSWORD`:

| Phone | Role |
| --- | --- |
| 9000000001 | Admin |
| 9000000002 | Front desk |
| 9000000003 | Phlebotomist |
| 9000000004 | Technician |
| 9000000005 | Pathologist |

Log in as the admin and do these in order:

1. **Users:** change each user's name, phone number and password to a real person's. Switch off the ones you do not need, and add more if you do. Give each person their own login, so the audit log says who did what. Only an admin can change a password.
2. **Report header:** your lab's name, address, registration number, footer and logo. Replace the "Demo data" footer. Add each pathologist's signature.
3. **Test catalogue:** check units, ranges, critical limits and prices. Switch off tests you do not do. To load many at once, use the CSV import; the page has a template.

## A normal day

| Who | Does what |
| --- | --- |
| Front desk | **Orders > New order:** search by phone, pick tests, save. Print the tube labels and receipt |
| Phlebotomist | **Collection:** scan the label, mark collected, or rejected with a reason |
| Technician | **Collection:** mark received. **Worklist:** type results |
| Pathologist | **Verify:** check flags and changes, then verify |
| Front desk or pathologist | Open the order, **Report**, **Print**, then **Mark delivered** |

- A report cannot be printed until every test in the order is verified.
- To fix a wrong result: **Results**, find the order, **Correct**, give the reason. It must be verified again, and the report says "Corrected report". Take back any copy already handed out.
- A barcode scanner that types like a keyboard works; no setup is needed.

### Printers

- **Label printer:** 50 × 25 mm labels. In the print window choose that printer, margins **None**, scale **100%**.
- **Sticker sheets:** choose the A4 layout on the labels page.
- **Reports:** ordinary A4 printer. Turn off the browser's own headers and footers.

Print one of each and scan a label before you start.

## Backups

LabSlip writes an encrypted backup to the `backups` folder once a day and keeps 14 days.

**A backup on the same PC is lost with the PC.** Copy the folder to a USB drive or another computer every week at least. Without `BACKUP_PASSPHRASE` a backup cannot be opened by anyone.

Back up now:

```sh
docker compose run --rm backup once
```

### Restore

This brings a backup back as the live database. The current one is kept under the name `labslip_old`. To move to a new PC, install as above, then copy the backup file into `backups` and use the same passphrase.

Run these one at a time.

1. Stop LabSlip and read the backup into a new database:

   ```sh
   docker compose stop app backup
   docker compose run --rm --no-deps --entrypoint sh backup restore.sh <backup file name> restored
   ```

   Go on **only** if it ends with `Restored ... into database restored`. If not, run `docker compose up -d` to carry on as before, and check the file name and passphrase.

2. Swap the databases and start again. Both renames happen, or neither:

   ```sh
   docker compose exec db psql -U labslip -d postgres -c "ALTER DATABASE labslip RENAME TO labslip_old; ALTER DATABASE restored RENAME TO labslip;"
   docker compose up -d
   ```

Log in and check the latest orders. Practise this once before you need it.

If `labslip_old` is left over from an earlier restore, the swap is refused. Once you are sure you no longer need it: `docker compose exec db psql -U labslip -d postgres -c "DROP DATABASE labslip_old"`

## Patient privacy

- Tell each patient why their details are recorded; the order form asks you to confirm consent.
- **Patients** (admin) can give a patient a copy of their data, or remove their name, phone and address. Removal cannot be undone; results stay without a name. Notes typed as free text are not cleared.
- Patients with no new order for `RETENTION_DAYS` (365 unless you change it) have these details removed automatically. Check how long your rules require you to keep them.
- Older backups still hold removed details for up to 14 days.
- **Audit log** shows who logged in, viewed reports and changed data. It cannot be edited.

## Updating

```sh
docker compose run --rm backup once
git pull
docker compose up -d --build
```

## Problems

| Problem | Try |
| --- | --- |
| The page does not open | `docker compose ps`, then `docker compose logs app`. Is Docker running? |
| Other computers cannot open it | Same network? Firewall? Has the PC's address changed? |
| Phones cannot open the QR code | Set `APP_URL` to the PC's network address, then `docker compose up -d` and print again |
| Port 5432 already in use | Add `DB_PORT=5440` to `.env` |
| Locked out after wrong passwords | Wait 15 minutes |
| No admin can log in | `docker compose exec app npx tsx prisma/reset-password.ts <phone> <new password>` |
| No backups appear | `docker compose logs backup`. The passphrase must not be `change-me` |

`docker compose down` stops LabSlip and keeps the data. **Never add `-v`: it deletes the database.**
