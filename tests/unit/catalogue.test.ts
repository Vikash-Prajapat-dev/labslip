import { describe, expect, it } from "vitest";
import { PANELS, TESTS } from "../../prisma/seed-data/catalogue";

describe("seed catalogue", () => {
  it("has 60 tests with unique codes", () => {
    expect(TESTS).toHaveLength(60);
    expect(new Set(TESTS.map((t) => t.code)).size).toBe(60);
  });

  it("only puts existing tests in panels", () => {
    const codes = new Set(TESTS.map((t) => t.code));
    for (const panel of PANELS) {
      for (const code of panel.codes) expect(codes, `${panel.name}: ${code}`).toContain(code);
    }
  });

  it("gives every test ranges with limits in the right order", () => {
    for (const test of TESTS) {
      expect(test.ranges.length, test.code).toBeGreaterThan(0);
      for (const range of test.ranges) {
        expect(range.ageMinDays, test.code).toBeLessThanOrEqual(range.ageMaxDays);
        const ordered = [range.criticalLow, range.low, range.high, range.criticalHigh].filter(
          (v) => v !== undefined,
        );
        expect(ordered, test.code).toEqual([...ordered].sort((a, b) => a - b));
      }
    }
  });

  it("never has two ranges for the same test, sex and age", () => {
    for (const test of TESTS) {
      for (const [i, a] of test.ranges.entries()) {
        for (const b of test.ranges.slice(i + 1)) {
          const sameSex = a.sex === b.sex || a.sex === "ANY" || b.sex === "ANY";
          const sameAge = a.ageMinDays <= b.ageMaxDays && b.ageMinDays <= a.ageMaxDays;
          expect(sameSex && sameAge, `${test.code} has overlapping ranges`).toBe(false);
        }
      }
    }
  });
});
