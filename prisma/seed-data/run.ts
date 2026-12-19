// The demo lab, users, catalogue and sample orders. Used by `prisma db seed` and the demo reset.
// Safe to run more than once: existing rows (including admin edits) are left alone.
import { randomBytes } from "node:crypto";
import { PrismaClient, type RejectReason, type Role, type Status } from "@prisma/client";
import bcrypt from "bcryptjs";
import { barcodeFor, nextAccession } from "../../src/lib/accession";
import { evaluate, selectRange } from "../../src/lib/flags";
import { ageInDays } from "../../src/lib/ranges";
import { orderStatus } from "../../src/lib/workflow";
import { PANELS, TESTS } from "./catalogue";

// Set by seed() before anything else runs.
let db: PrismaClient;
// A slow PC or a far-away demo database can pass Prisma's five-second default.
const SLOW = { maxWait: 20_000, timeout: 30_000 };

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
  // The nightly reset only ever wipes a database marked here: one that was empty when
  // it was seeded in demo mode (see src/lib/demo-reset.ts).
  const demo = process.env.DEMO_MODE === "true" && (await db.patient.count()) === 0;
  await db.lab.upsert({
    where: { id: "lab" },
    update: {},
    create: { id: "lab", ...data, settings: demo ? { demo: true } : {} },
  });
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

/**
 * Demo results for the sample orders that are in process: a third verified, a third waiting to be
 * verified, a third half typed. Only for the invented patients, and only once.
 */
async function seedResults() {
  if ((await db.result.count()) > 0) return;

  const tech = await db.user.findUniqueOrThrow({ where: { phone: "9000000004" } });
  const pathologist = await db.user.findUniqueOrThrow({ where: { phone: "9000000005" } });
  const orders = await db.order.findMany({
    where: { patient: { phone: { startsWith: "00000" } }, orderTests: { some: { status: "IN_PROCESS" } } },
    orderBy: { createdAt: "asc" },
    include: {
      patient: true,
      orderTests: { orderBy: { testId: "asc" }, include: { test: { include: { ranges: true } } } },
    },
  });
  const num = (value: unknown) => (value === null ? null : Number(value));

  for (const [i, order] of orders.entries()) {
    const stage = i % 3;
    const waiting = order.orderTests.filter((t) => t.status === "IN_PROCESS");
    const entered = stage === 2 ? waiting.slice(0, Math.ceil(waiting.length / 2)) : waiting;
    const at = (minutes: number) => new Date(order.createdAt.getTime() + minutes * 60 * 1000);

    await db.$transaction(async (tx) => {
      for (const [n, orderTest] of entered.entries()) {
        const { test } = orderTest;
        const ranges = test.ranges.map((r) => ({
          ...r,
          low: num(r.low),
          high: num(r.high),
          criticalLow: num(r.criticalLow),
          criticalHigh: num(r.criticalHigh),
        }));
        const age = ageInDays(order.patient, order.createdAt);
        const range = selectRange(ranges, order.patient.sex, age);
        if (!range) continue;

        const low = range.low ?? (range.high ?? 0) * 0.5;
        const high = range.high ?? (range.low ?? 0) * 1.5;
        let value = (low + high) / 2;
        // A few abnormal ones, and one critical, so the flags have something to show.
        if ((i + n) % 5 === 1) value = high * 1.1;
        if (i === 1 && range.criticalHigh !== null) value = range.criticalHigh * 1.1;
        const typed = range.text ?? value.toFixed(test.decimals);

        const outcome = evaluate({ unit: test.unit, ranges }, order.patient.sex, age, typed);
        if ("error" in outcome) throw new Error(`${test.code}: ${outcome.error}`);
        await tx.result.create({
          data: {
            ...outcome,
            orderTestId: orderTest.id,
            version: 1,
            enteredById: tech.id,
            enteredAt: at(60),
            ...(stage === 0 && { verifiedById: pathologist.id, verifiedAt: at(90) }),
          },
        });
        orderTest.status = stage === 0 ? "VERIFIED" : "RESULTED";
        await tx.orderTest.update({ where: { id: orderTest.id }, data: { status: orderTest.status } });
      }

      for (const sampleId of new Set(order.orderTests.map((t) => t.sampleId))) {
        const inTube = order.orderTests.filter((t) => t.sampleId === sampleId);
        await tx.sample.update({
          where: { id: sampleId },
          data: { status: orderStatus(inTube.map((t) => t.status)) },
        });
      }
      await tx.order.update({
        where: { id: order.id },
        data: { status: orderStatus(order.orderTests.map((t) => t.status)) },
      });
    }, SLOW);
  }
}

// Orders are made as far as "in process"; seedResults takes them further.
async function seedOrders() {
  if ((await db.order.count()) > 0) return;

  const desk = await db.user.findUniqueOrThrow({ where: { phone: "9000000002" } });
  const collector = await db.user.findUniqueOrThrow({ where: { phone: "9000000003" } });
  const panels = await db.panel.findMany({ include: { tests: { include: { test: true } } } });

  for (let i = 0; i < SAMPLE_ORDER_COUNT; i++) {
    const createdAt = new Date(Date.now() - (SAMPLE_ORDER_COUNT - i) * 3 * 60 * 60 * 1000);
    const status = SAMPLE_STATUSES[i % SAMPLE_STATUSES.length];
    const panelName = SAMPLE_PANELS[i % SAMPLE_PANELS.length];
    const tests = panels.find((p) => p.name === panelName)!.tests.map((t) => t.test);
    const collected = status !== "ORDERED";
    const received = status === "RECEIVED" || status === "IN_PROCESS" || status === "REJECTED";

    await db.$transaction(async (tx) => {
      const accessionNo = await nextAccession(tx, createdAt);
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
            barcode: barcodeFor(accessionNo, index + 1),
            sampleType,
            status,
            collectedAt: collected ? new Date(createdAt.getTime() + 10 * 60 * 1000) : null,
            collectedById: collected ? collector.id : null,
            receivedAt: received ? new Date(createdAt.getTime() + 30 * 60 * 1000) : null,
            rejectReason: status === "REJECTED" ? REJECT_REASONS[i % REJECT_REASONS.length] : null,
            rejectedAt: status === "REJECTED" ? new Date(createdAt.getTime() + 40 * 60 * 1000) : null,
          },
        });
        await tx.orderTest.createMany({
          data: tests
            .filter((t) => t.sampleType === sampleType)
            .map((t) => ({ orderId: order.id, testId: t.id, sampleId: sample.id, status })),
        });
      }
    }, SLOW);
  }
}

/** `sampleData: false` leaves out the invented patients and orders, for a real lab. */
export async function seed(client: PrismaClient, { sampleData = true } = {}) {
  db = client;
  await seedLab();
  await seedUsers();
  await seedCatalogue();
  if (sampleData) {
    await seedOrders();
    await seedResults();
  }

  const [users, tests, ranges, panels, orders] = await Promise.all([
    db.user.count(),
    db.test.count(),
    db.referenceRange.count(),
    db.panel.count(),
    db.order.count(),
  ]);
  console.log({ users, tests, ranges, panels, orders });
}
