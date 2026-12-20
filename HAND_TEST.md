# Test by hand before showing LabSlip to a lab

The automated tests cover the screens and rules. This list covers what they cannot: real hardware, other devices, people and judgement.

## Install, as the lab would

- [ ] Install on a second PC following only [ADMIN_GUIDE.md](ADMIN_GUIDE.md). Note every place you had to guess.
- [ ] Restart that PC. LabSlip comes back by itself and the data is there.
- [ ] Open it from another computer and a phone on the same network.
- [ ] Turn the internet off. Order, result and print still work.

## Printing and scanning

- [ ] Tube label on a 50 × 25 mm label printer: nothing cut off, sits straight on a tube.
- [ ] A4 sticker sheet lines up.
- [ ] A barcode scanner reads a printed label into the Collection screen.
- [ ] Report on A4: one with 1 test, one with a full CBC, LFT, KFT and lipid (page breaks, header, signature).
- [ ] A phone camera reads the QR code and opens "current". Needs `APP_URL` set to the PC's address.
- [ ] The receipt is what the front desk would hand a patient.
- [ ] Press Ctrl+P on an unverified result: no result comes out.

## One full day, five people or five browsers

- [ ] New patient, two tests, labels, collect, receive, enter, verify, print, deliver.
- [ ] Reject a sample, collect again, finish the order.
- [ ] Correct a verified result: "Corrected report", and the old QR says "replaced".
- [ ] Enter a critical value: it stands out to the technician and the pathologist.
- [ ] Order the same patient again with a very different result: the change is pointed out.
- [ ] Two people ordering at the same moment get different accession numbers.
- [ ] Time one order on LabSlip against the paper way.

## Clinical and legal, with the pathologist

- [ ] Every reference range, unit, decimal place and critical limit for the tests they do.
- [ ] Age and sex bands, especially children and newborns.
- [ ] The report layout and wording; lab name and registration number.
- [ ] The consent sentence on the order form, and how long patient details must be kept (`RETENTION_DAYS`).

## Language

- [ ] A Hindi reader goes through every screen, a printed report and the landing page.

## Safety net

- [ ] Copy a backup to a USB drive and restore it on the second PC.
- [ ] The backup passphrase is written down and stored away from the PC.
- [ ] All five starting passwords are changed, and unused users switched off.
- [ ] A wrong password five times locks that number for 15 minutes.
