// Safe to run more than once: existing rows (including admin edits) are left alone.
import { randomBytes } from "node:crypto";
import { PrismaClient, type RejectReason, type Role, type Status } from "@prisma/client";
import bcrypt from "bcryptjs";
import { PANELS, TESTS } from "./seed-data/catalogue";

const db = new PrismaClient();

const USERS: { name: string; phone: string; role: Role }[] = [
  { name: "Demo Admin", phone: "9000000001", role: "ADMIN" },
  { name: "Demo Front Desk", phone: "9000000002", role: "DESK" },
  { name: "Demo Collector", phone: "9000000003", role: "COLLECTOR" },
  { name: "Demo Technician", phone: "9000000004", role: "TECH" },
  { name: "Demo Pathologist", phone: "9000000005", role: "VERIFIER" },
];

const FIRST_NAMES = ["Aarav", "Diya", "Kabir", "Meera", "Rohan", "Sana", "Vivaan", "Zoya", "Ishaan", "Anika"];
const LAST_NAMES = ["Testwala", "Demopuri", "Sampleker", "Mockerjee"];
const DOCTORS = ["Dr. Demo Rao", "Dr. Sample Khan", null];
const SAMPLE_PANELS = PANELS.map((p) => p.name);
const SAMPLE_STATUSES: Status[] = ["ORDERED", "COLLECTED", "RECEIVED", "IN_PROCESS", "REJECTED"];
const REJECT_REASONS: RejectReason[] = ["HAEMOLYSED", "INSUFFICIENT", "WRONG_TUBE", "UNLABELLED", "CLOTTED"];
const SAMPLE_ORDER_COUNT = 40;

async function seedLab() {
  const data = {
    name: "LabSlip Demo Laboratory",
    address: "1 Sample Road, Demo Nagar",
    registrationNo: "DEMO-0000",
    reportFooter: "Demo data. Not a real medical report.",
  };
  await db.lab.upsert({ where: { id: "lab" }, update: {}, create: { id: "lab", ...data } });
}

async function seedUsers() {
  const existing = await db.user.count({ where: { phone: { in: USERS.map((u) => u.phone) } } });
  if (existing === USERS.length) return;

  const fromEnv = process.env.SEED_PASSWORD?.trim();
  const password = fromEnv || randomBytes(9).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 12);
  for (const user of USERS) {
    await db.user.upsert({
      where: { phone: user.phone },
      update: {},
      create: { ...user, passwordHash },
    });
  }
  console.log(
    fromEnv
      ? "Demo users created with the password in SEED_PASSWORD."
      : `Demo users created. Password (shown only once): ${password}`,
  );
}

async function seedCatalogue() {
  for (const { ranges, ...test } of TESTS) {
    const found = await db.test.findUnique({ where: { code: test.code } });
    if (!found) await db.test.create({ data: { ...test, ranges: { create: ranges } } });
  }
  for (const panel of PANELS) {
    const found = await db.panel.findUnique({ where: { name: panel.name } });
    if (found) continue;
    const tests = await db.test.findMany({ where: { code: { in: panel.codes } } });
    await db.panel.create({
      data: { name: panel.name, tests: { create: tests.map((t) => ({ testId: t.id })) } },
    });
  }
}

/** yymmdd in Indian time, the lab's day. */
function labDay(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get("year")}${get("month")}${get("day")}`;
}

// Orders stop before result entry: results are added once flagging exists (Phase 4).
async function seedOrders() {
  if ((await db.order.count()) > 0) return;

  const desk = await db.user.findUniqueOrThrow({ where: { phone: "9000000002" } });
  const collector = await db.user.findUniqueOrThrow({ where: { phone: "9000000003" } });
  const panels = await db.panel.findMany({ include: { tests: { include: { test: true } } } });
  const perDay = new Map<string, number>();

  for (let i = 0; i < SAMPLE_ORDER_COUNT; i++) {
    const createdAt = new Date(Date.now() - (SAMPLE_ORDER_COUNT - i) * 3 * 60 * 60 * 1000);
    const day = labDay(createdAt);
    const seq = (perDay.get(day) ?? 0) + 1;
    perDay.set(day, seq);
    const accessionNo = `LS-${day}-${String(seq).padStart(4, "0")}`;

    const status = SAMPLE_STATUSES[i % SAMPLE_STATUSES.length];
    const panelName = SAMPLE_PANELS[i % SAMPLE_PANELS.length];
    const tests = panels.find((p) => p.name === panelName)!.tests.map((t) => t.test);
    const collected = status !== "ORDERED";
    const received = status === "RECEIVED" || status === "IN_PROCESS" || status === "REJECTED";

    await db.$transaction(async (tx) => {
      const patient = await tx.patient.create({
        data: {
          name: `${FIRST_NAMES[i % FIRST_NAMES.length]} ${LAST_NAMES[i % LAST_NAMES.length]}`,
          // Not a real Indian mobile range.
          phone: `00000${String(i + 1).padStart(5, "0")}`,
          ageYears: 18 + ((i * 7) % 60),
          sex: i % 2 === 0 ? "M" : "F",
          createdAt,
          ageRecordedAt: createdAt,
        },
      });
      const order = await tx.order.create({
        data: {
          accessionNo,
          patientId: patient.id,
          referringDoctor: DOCTORS[i % DOCTORS.length],
          priority: i % 8 === 0 ? "URGENT" : "ROUTINE",
          status,
          createdById: desk.id,
          createdAt,
        },
      });

      const sampleTypes = [...new Set(tests.map((t) => t.sampleType))];
      for (const [index, sampleType] of sampleTypes.entries()) {
        const sample = await tx.sample.create({
          data: {
            orderId: order.id,
            barcode: `${accessionNo}-${index + 1}`,
            sampleType,
            status,
            collectedAt: collected ? new Date(createdAt.getTime() + 10 * 60 * 1000) : null,
            collectedById: collected ? collector.id : null,
            receivedAt: received ? new Date(createdAt.getTime() + 30 * 60 * 1000) : null,
            rejectReason: status === "REJECTED" ? REJECT_REASONS[i % REJECT_REASONS.length] : null,
          },
        });
        await tx.orderTest.createMany({
          data: tests
            .filter((t) => t.sampleType === sampleType)
            .map((t) => ({ orderId: order.id, testId: t.id, sampleId: sample.id, status })),
        });
      }
    });
  }
}

async function main() {
  await seedLab();
  await seedUsers();
  await seedCatalogue();
  if (process.env.SEED_SAMPLE_DATA !== "false") await seedOrders();

  const [users, tests, ranges, panels, orders] = await Promise.all([
    db.user.count(),
    db.test.count(),
    db.referenceRange.count(),
    db.panel.count(),
    db.order.count(),
  ]);
  console.log({ users, tests, ranges, panels, orders });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
