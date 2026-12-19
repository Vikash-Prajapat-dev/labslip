// Database reads for the catalogue, shared by the API routes and the pages.
import type { Prisma } from "@prisma/client";
import { db } from "./db";

export const testInclude = {
  ranges: { orderBy: [{ ageMinDays: "asc" }, { sex: "asc" }] },
} satisfies Prisma.TestInclude;
type TestRow = Prisma.TestGetPayload<{ include: typeof testInclude }>;

const num = (value: Prisma.Decimal | null) => (value === null ? null : Number(value));

/** Decimals become plain numbers so the result can go to the browser. */
export function toTestDto({ ranges, ...test }: TestRow) {
  return {
    ...test,
    ranges: ranges.map((r) => ({
      sex: r.sex,
      ageMinDays: r.ageMinDays,
      ageMaxDays: r.ageMaxDays,
      low: num(r.low),
      high: num(r.high),
      criticalLow: num(r.criticalLow),
      criticalHigh: num(r.criticalHigh),
      text: r.text,
    })),
  };
}
export type TestDto = ReturnType<typeof toTestDto>;

export async function listTests() {
  const tests = await db.test.findMany({ include: testInclude, orderBy: [{ department: "asc" }, { name: "asc" }] });
  return tests.map(toTestDto);
}

export async function findTest(id: string) {
  const test = await db.test.findUnique({ where: { id }, include: testInclude });
  return test && toTestDto(test);
}

export async function listPanels() {
  const panels = await db.panel.findMany({
    orderBy: { name: "asc" },
    include: { tests: { include: { test: { select: { id: true, code: true, name: true } } } } },
  });
  return panels.map((p) => ({ id: p.id, name: p.name, tests: p.tests.map((t) => t.test) }));
}
export type PanelDto = Awaited<ReturnType<typeof listPanels>>[number];
