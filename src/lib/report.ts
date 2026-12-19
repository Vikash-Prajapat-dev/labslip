// The patient's report: issuing a version, reading it back, delivery and the public check.
import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { HttpError } from "./api";
import { audit } from "./audit";
import { db } from "./db";
import { ageInDays } from "./ranges";
import { DEPARTMENTS } from "./schemas";
import { istDay, sameResults } from "./summaries";
import { canMove, orderStatus } from "./workflow";

const reportInclude = {
  patient: true,
  samples: { orderBy: { barcode: "asc" } },
  reports: { orderBy: { version: "desc" } },
  orderTests: {
    orderBy: { testId: "asc" },
    include: {
      test: true,
      results: {
        orderBy: { version: "desc" },
        include: { verifiedBy: { select: { name: true, role: true, signatureUrl: true } } },
      },
    },
  },
} satisfies Prisma.OrderInclude;
type ReportOrder = Prisma.OrderGetPayload<{ include: typeof reportInclude }>;

/** A report exists only when every test in the order is verified. */
const isReady = (order: ReportOrder) =>
  order.orderTests.length > 0 && order.orderTests.every((t) => t.status === "VERIFIED" || t.status === "DELIVERED");

const latestIds = (order: ReportOrder) => order.orderTests.map((t) => t.results[0]?.id ?? "");

function build(order: ReportOrder, issue: ReportOrder["reports"][number]) {
  const shown = new Set(issue.resultIds);
  const rows = order.orderTests.flatMap((orderTest) => {
    const result = orderTest.results.find((r) => shown.has(r.id));
    if (!result) return [];
    // A version someone had already signed means this report corrects an earlier one.
    const earlier = orderTest.results.find((r) => r.version < result.version && r.verifiedAt);
    return [
      {
        department: orderTest.test.department,
        name: orderTest.test.name,
        method: orderTest.test.method,
        valueText: result.valueText,
        unit: result.unit,
        refText: result.refText,
        flag: result.flag,
        comment: result.comment,
        verifiedBy: result.verifiedBy,
        earlier: earlier ? { valueText: earlier.valueText, reason: result.correctionReason } : null,
      },
    ];
  });
  const signers = new Map(rows.flatMap((r) => (r.verifiedBy ? [[r.verifiedBy.name, r.verifiedBy] as const] : [])));

  return {
    version: issue.version,
    code: issue.code,
    issuedAt: issue.createdAt,
    corrected: rows.some((r) => r.earlier),
    groups: DEPARTMENTS.map((department) => ({
      department,
      rows: rows.filter((r) => r.department === department),
    })).filter((g) => g.rows.length > 0),
    signers: [...signers.values()],
  };
}

/**
 * Reads an order's report, issuing a new version if the verified results have changed since the last
 * one. `asked` shows an earlier version. Every view is written to the audit log.
 */
export async function openReport(accessionNo: string, userId: string, asked?: number) {
  return db.$transaction(async (tx) => {
    const found = await tx.order.findUnique({ where: { accessionNo }, select: { id: true } });
    if (!found) throw new HttpError(404, "not_found", "No order has that accession number");
    // Two people opening it at once must not issue two versions.
    await tx.$queryRaw`SELECT id FROM "order" WHERE id = ${found.id} FOR UPDATE`;
    const order = await tx.order.findUniqueOrThrow({ where: { id: found.id }, include: reportInclude });

    const ready = isReady(order);
    const issues = [...order.reports];
    if (ready && !(issues[0] && sameResults(issues[0].resultIds, latestIds(order)))) {
      issues.unshift(
        await tx.report.create({
          data: {
            orderId: order.id,
            version: (issues[0]?.version ?? 0) + 1,
            code: randomBytes(12).toString("base64url"),
            resultIds: latestIds(order),
            createdById: userId,
          },
        }),
      );
    }

    const current = ready ? issues[0] : undefined;
    const issue = asked ? issues.find((r) => r.version === asked) : current;
    if (asked && !issue) throw new HttpError(404, "not_found", "No such report version");
    if (issue) {
      await audit(tx, {
        actorUserId: userId,
        action: "report.view",
        entity: "Order",
        entityId: order.id,
        meta: { version: issue.version },
      });
    }

    const { patient } = order;
    const collected = order.samples.flatMap((s) => (s.collectedAt && !s.rejectReason ? [s.collectedAt] : []));
    return {
      accessionNo,
      ready,
      delivered: ready && order.orderTests.every((t) => t.status === "DELIVERED"),
      patient: {
        name: patient.name,
        sex: patient.sex,
        ageDays: ageInDays(patient, collected[0] ?? order.createdAt),
      },
      referringDoctor: order.referringDoctor,
      orderedAt: order.createdAt,
      samples: order.samples
        .filter((s) => !s.rejectReason)
        .map((s) => ({ sampleType: s.sampleType, collectedAt: s.collectedAt, receivedAt: s.receivedAt })),
      versions: issues.map((r) => ({ version: r.version, issuedAt: r.createdAt })),
      /** False for an earlier version, which must not be printed. */
      current: Boolean(issue && current && issue.id === current.id),
      report: issue ? build(order, issue) : null,
    };
  });
}

export type ReportView = Awaited<ReturnType<typeof openReport>>;

export async function markDelivered(accessionNo: string, userId: string) {
  return db.$transaction(async (tx) => {
    const found = await tx.order.findUnique({ where: { accessionNo }, select: { id: true } });
    if (!found) throw new HttpError(404, "not_found", "No order has that accession number");
    await tx.$queryRaw`SELECT id FROM "order" WHERE id = ${found.id} FOR UPDATE`;
    const order = await tx.order.findUniqueOrThrow({ where: { id: found.id }, include: reportInclude });
    if (!isReady(order)) throw new HttpError(409, "not_ready", "Every test must be verified first");

    const waiting = order.orderTests.filter((t) => canMove(t.status, "DELIVERED"));
    if (waiting.length === 0) throw new HttpError(409, "not_allowed", "Already marked delivered");
    await tx.orderTest.updateMany({ where: { id: { in: waiting.map((t) => t.id) } }, data: { status: "DELIVERED" } });
    for (const sampleId of new Set(waiting.map((t) => t.sampleId))) {
      await tx.sample.update({ where: { id: sampleId }, data: { status: "DELIVERED" } });
    }
    await tx.order.update({
      where: { id: order.id },
      data: { status: orderStatus(order.orderTests.map(() => "DELIVERED" as const)) },
    });
    await audit(tx, { actorUserId: userId, action: "report.deliver", entity: "Order", entityId: order.id });
    return { status: "DELIVERED" as const };
  });
}

/** For the public: only whether a printed report is still the current one, and its date. */
export async function checkReport(code: string) {
  const issue = await db.report.findUnique({
    where: { code },
    include: { order: { include: reportInclude } },
  });
  if (!issue) return null;
  const current = isReady(issue.order) && sameResults(issue.resultIds, latestIds(issue.order));
  return { status: current ? ("current" as const) : ("replaced" as const), issuedOn: istDay(issue.createdAt) };
}
