// Reads for the reports screen: turnaround, workload, rejected samples and the results export.
import { db } from "./db";
import { ageInDays, shortAge } from "./ranges";
import { istDay, summariseTat, toCsv, type dayRange } from "./summaries";

type Range = ReturnType<typeof dayRange>;

/** Collection to first verification, for tests first verified in the range. */
export async function turnaround({ gte, lt }: Range) {
  const tests = await db.orderTest.findMany({
    where: { results: { some: { verifiedAt: { gte, lt } } } },
    include: {
      test: { select: { code: true, name: true } },
      sample: { select: { collectedAt: true } },
      results: { where: { verifiedAt: { not: null } }, orderBy: { version: "asc" }, take: 1 },
    },
  });
  return summariseTat(
    tests.flatMap(({ test, sample, results }) => {
      const verified = results[0]?.verifiedAt;
      if (!verified || !sample.collectedAt || verified < gte || verified >= lt) return [];
      return [{ ...test, minutes: Math.round((verified.getTime() - sample.collectedAt.getTime()) / 60_000) }];
    }),
  );
}

export function rejectedSamples({ gte, lt }: Range) {
  return db.sample.findMany({
    where: { rejectReason: { not: null }, rejectedAt: { gte, lt } },
    orderBy: { rejectedAt: "desc" },
    include: {
      order: { select: { accessionNo: true, patient: { select: { name: true } } } },
      collectedBy: { select: { name: true } },
    },
  });
}

/** Orders, tests and rejections for each Indian day, newest first. */
export async function workload(range: Range) {
  const [orders, rejected] = await Promise.all([
    db.order.findMany({
      where: { createdAt: { gte: range.gte, lt: range.lt } },
      select: { createdAt: true, _count: { select: { orderTests: true } } },
    }),
    rejectedSamples(range),
  ]);
  const days = new Map<string, { orders: number; tests: number; rejected: number }>();
  const day = (at: Date) => {
    const key = istDay(at);
    const found = days.get(key) ?? { orders: 0, tests: 0, rejected: 0 };
    days.set(key, found);
    return found;
  };
  for (const order of orders) {
    const found = day(order.createdAt);
    found.orders += 1;
    found.tests += order._count.orderTests;
  }
  for (const sample of rejected) day(sample.rejectedAt!).rejected += 1;
  return [...days].map(([date, counts]) => ({ date, ...counts })).sort((a, b) => b.date.localeCompare(a.date));
}

/** Verified results only, and no names or phone numbers: the accession number identifies the order. */
export async function resultsCsv({ gte, lt }: Range) {
  const tests = await db.orderTest.findMany({
    where: { status: { in: ["VERIFIED", "DELIVERED"] }, order: { createdAt: { gte, lt } } },
    orderBy: [{ order: { createdAt: "asc" } }, { testId: "asc" }],
    include: {
      order: { include: { patient: true } },
      sample: { select: { collectedAt: true } },
      test: { select: { code: true, name: true, department: true } },
      results: { orderBy: { version: "desc" }, take: 1 },
    },
  });
  const stamp = (at: Date | null) => (at ? at.toISOString() : null);
  return toCsv(
    ["accession_no", "order_date", "sex", "age", "department", "test_code", "test_name", "result", "unit",
      "reference_range", "flag", "version", "collected_at", "verified_at"],
    tests.flatMap(({ order, sample, test, results }) =>
      results.map((r) => [
        order.accessionNo,
        istDay(order.createdAt),
        order.patient.sex,
        shortAge(ageInDays(order.patient, sample.collectedAt ?? order.createdAt)),
        test.department,
        test.code,
        test.name,
        r.valueText,
        r.unit,
        r.refText,
        r.flag,
        r.version,
        stamp(sample.collectedAt),
        stamp(r.verifiedAt),
      ]),
    ),
  );
}
