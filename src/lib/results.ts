// Result entry, verification, and the reads behind the worklist and verification screens.
import type { Department, Prisma } from "@prisma/client";
import type { z } from "zod";
import { HttpError } from "./api";
import { testInclude, toTestDto } from "./catalogue";
import { db } from "./db";
import { delta, evaluate, isNumericTest, rangeLabel, selectRange } from "./flags";
import { ageInDays } from "./ranges";
import type { resultSchema } from "./schemas";
import { canMove, orderStatus, type StatusName } from "./workflow";

type Tx = Prisma.TransactionClient;

/** Waiting for a first result. */
const TO_DO: StatusName[] = ["RECEIVED", "IN_PROCESS"];
/** Has a result. */
const DONE: StatusName[] = ["RESULTED", "VERIFIED", "DELIVERED"];

/** One change to an order's results at a time. */
const lockOrder = (tx: Tx, orderId: string) => tx.$queryRaw`SELECT id FROM "order" WHERE id = ${orderId} FOR UPDATE`;

/** A tube and an order are as far along as their slowest test. */
async function refreshStatuses(tx: Tx, orderId: string, sampleId: string) {
  const tests = await tx.orderTest.findMany({ where: { orderId }, select: { status: true, sampleId: true } });
  const inTube = tests.filter((t) => t.sampleId === sampleId);
  await tx.sample.update({ where: { id: sampleId }, data: { status: orderStatus(inTube.map((t) => t.status)) } });
  await tx.order.update({ where: { id: orderId }, data: { status: orderStatus(tests.map((t) => t.status)) } });
}

/** Saves a first result, or a correction as a new version. Nothing is ever overwritten. */
export async function enterResult(input: z.output<typeof resultSchema>, userId: string) {
  return db.$transaction(async (tx) => {
    const found = await tx.orderTest.findUnique({ where: { id: input.orderTestId }, select: { orderId: true } });
    if (!found) throw new HttpError(404, "not_found", "No such test");
    await lockOrder(tx, found.orderId);

    const orderTest = await tx.orderTest.findUniqueOrThrow({
      where: { id: input.orderTestId },
      include: {
        test: { include: testInclude },
        sample: true,
        order: { include: { patient: true } },
        results: { orderBy: { version: "desc" }, take: 1 },
      },
    });
    const current = orderTest.results[0];
    if ((current?.version ?? 0) !== input.previousVersion) {
      throw new HttpError(409, "conflict", "This result was changed by someone else. Reload and check it.");
    }
    if (!(current ? DONE : TO_DO).includes(orderTest.status)) {
      throw new HttpError(409, "not_allowed", "The sample has not been received in the lab");
    }

    const { patient, createdAt } = orderTest.order;
    const age = ageInDays(patient, orderTest.sample.collectedAt ?? createdAt);
    const outcome = evaluate(toTestDto(orderTest.test), patient.sex, age, input.value);
    if ("error" in outcome) throw new HttpError(400, "invalid_input", outcome.error!);
    if (current && current.valueText === outcome.valueText && current.comment === input.comment) {
      throw new HttpError(400, "invalid_input", "Nothing has changed");
    }

    const result = await tx.result.create({
      data: {
        ...outcome,
        orderTestId: orderTest.id,
        version: input.previousVersion + 1,
        comment: input.comment,
        correctionReason: current ? input.reason : null,
        enteredById: userId,
      },
    });
    // A received test passes through IN_PROCESS to RESULTED in this one step.
    // A correction to a verified result goes back to be verified again.
    if (orderTest.status !== "RESULTED") {
      await tx.orderTest.update({ where: { id: orderTest.id }, data: { status: "RESULTED" } });
      await refreshStatuses(tx, orderTest.orderId, orderTest.sampleId);
    }
    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        action: current ? "result.correct" : "result.enter",
        entity: "Result",
        entityId: result.id,
        meta: { version: result.version, ...(current && { reason: input.reason }) },
      },
    });
    return { id: result.id, version: result.version, flag: result.flag };
  });
}

/** Signs off exactly the version the pathologist saw. */
export async function verifyResult(id: string, userId: string) {
  return db.$transaction(async (tx) => {
    const found = await tx.result.findUnique({ where: { id }, select: { orderTest: { select: { orderId: true } } } });
    if (!found) throw new HttpError(404, "not_found", "No such result");
    await lockOrder(tx, found.orderTest.orderId);

    const result = await tx.result.findUniqueOrThrow({
      where: { id },
      include: { orderTest: { include: { results: { orderBy: { version: "desc" }, take: 1 } } } },
    });
    const { orderTest } = result;
    if (orderTest.results[0].id !== id) {
      throw new HttpError(409, "conflict", "This result has been corrected since. Reload and check it.");
    }
    if (result.verifiedAt || !canMove(orderTest.status, "VERIFIED")) {
      throw new HttpError(409, "not_allowed", "This result is not waiting to be verified");
    }

    await tx.result.update({ where: { id }, data: { verifiedById: userId, verifiedAt: new Date() } });
    await tx.orderTest.update({ where: { id: orderTest.id }, data: { status: "VERIFIED" } });
    await refreshStatuses(tx, orderTest.orderId, orderTest.sampleId);
    await tx.auditLog.create({
      data: { actorUserId: userId, action: "result.verify", entity: "Result", entityId: id },
    });
    return { id, status: "VERIFIED" as const };
  });
}

/** Orders with their tests, each test with its range, result history and previous result. */
async function loadOrders(where: Prisma.OrderWhereInput, testWhere: Prisma.OrderTestWhereInput) {
  const person = { select: { name: true } };
  const orders = await db.order.findMany({
    where,
    // URGENT sorts after ROUTINE in the database's list, so descending puts it first.
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    take: 100,
    include: {
      patient: true,
      orderTests: {
        where: testWhere,
        // Ids rise with creation, so this is the order of the catalogue.
        orderBy: { testId: "asc" },
        include: {
          test: { include: testInclude },
          sample: true,
          results: { orderBy: { version: "desc" }, include: { enteredBy: person, verifiedBy: person } },
        },
      },
    },
  });

  const earlier = await db.orderTest.findMany({
    where: {
      status: { in: ["VERIFIED", "DELIVERED"] },
      testId: { in: orders.flatMap((o) => o.orderTests.map((t) => t.testId)) },
      order: { patientId: { in: orders.map((o) => o.patientId) } },
    },
    orderBy: { order: { createdAt: "desc" } },
    include: {
      order: { select: { patientId: true, createdAt: true } },
      results: { orderBy: { version: "desc" }, take: 1 },
    },
  });

  return orders.map((order) => ({
    id: order.id,
    accessionNo: order.accessionNo,
    priority: order.priority,
    createdAt: order.createdAt,
    patientName: order.patient.name,
    sex: order.patient.sex,
    ageDays: ageInDays(order.patient, order.createdAt),
    tests: order.orderTests.map((orderTest) => {
      const test = toTestDto(orderTest.test);
      const age = ageInDays(order.patient, orderTest.sample.collectedAt ?? order.createdAt);
      const range = selectRange(test.ranges, order.patient.sex, age);
      const versions = orderTest.results.map((r) => ({
        id: r.id,
        version: r.version,
        valueText: r.valueText,
        flag: r.flag,
        unit: r.unit,
        refText: r.refText,
        comment: r.comment,
        reason: r.correctionReason,
        enteredBy: r.enteredBy.name,
        enteredAt: r.enteredAt,
        verifiedBy: r.verifiedBy?.name ?? null,
        verifiedAt: r.verifiedAt,
      }));
      const last = earlier.find(
        (e) =>
          e.testId === orderTest.testId &&
          e.order.patientId === order.patientId &&
          e.order.createdAt < order.createdAt,
      );
      const before = last?.results[0];
      const previous = before
        ? { valueText: before.valueText, unit: before.unit, at: last.order.createdAt }
        : null;
      return {
        orderTestId: orderTest.id,
        code: test.code,
        name: test.name,
        department: test.department,
        status: orderTest.status,
        barcode: orderTest.sample.barcode,
        unit: test.unit,
        numeric: isNumericTest(test),
        range,
        rangeText: rangeLabel(range),
        versions,
        previous,
        delta: previous && versions[0] ? delta(versions[0], previous) : null,
      };
    }),
  }));
}

export type ResultOrder = Awaited<ReturnType<typeof loadOrders>>[number];
export type ResultTest = ResultOrder["tests"][number];

/** Orders with something left to do in a department, showing what is already entered too. */
export function worklist(department: Department) {
  return loadOrders(
    { orderTests: { some: { status: { in: TO_DO }, test: { department } } } },
    { status: { in: [...TO_DO, ...DONE] }, test: { department } },
  );
}

export async function worklistCounts(departments: readonly Department[]) {
  return Promise.all(
    departments.map((department) => db.orderTest.count({ where: { status: { in: TO_DO }, test: { department } } })),
  );
}

const needsCare = (test: ResultTest) =>
  Number(test.versions[0]?.flag === "CRITICAL") * 2 + Number(Boolean(test.delta?.alert));

/** Results waiting for the pathologist, critical ones first. */
export async function verificationQueue() {
  const orders = await loadOrders({ orderTests: { some: { status: "RESULTED" } } }, { status: "RESULTED" });
  const worst = (order: ResultOrder) => Math.max(...order.tests.map(needsCare));
  return orders.sort((a, b) => worst(b) - worst(a));
}

export async function orderResults(orderId: string) {
  return (await loadOrders({ id: orderId }, {}))[0] ?? null;
}
