import { describe, expect, it } from "vitest";
import { barcodeFor, formatAccession, labDay, nextAccession } from "@/lib/accession";

/** Behaves like the counter table: one number per day, only ever going up. */
function fakeCounter(start: Record<string, number> = {}) {
  const rows = new Map(Object.entries(start));
  return {
    rows,
    accessionCounter: {
      async upsert({ where }: { where: { day: string } }) {
        const last = (rows.get(where.day) ?? 0) + 1;
        rows.set(where.day, last);
        return { day: where.day, last };
      },
    },
  };
}

describe("accession numbers", () => {
  it("looks like LS-261213-0042", () => {
    expect(formatAccession("261213", 42)).toBe("LS-261213-0042");
  });

  it("grows past four digits instead of wrapping round", () => {
    expect(formatAccession("261213", 10000)).toBe("LS-261213-10000");
  });

  it("uses the Indian date, which changes at 18:30 UTC", () => {
    expect(labDay(new Date("2026-12-13T18:29:59Z"))).toBe("261213");
    expect(labDay(new Date("2026-12-13T18:30:00Z"))).toBe("261214");
    expect(labDay(new Date("2026-12-31T18:30:00Z"))).toBe("270101");
  });

  it("counts up within a day and starts again after midnight", async () => {
    const tx = fakeCounter();
    const before = new Date("2026-12-13T18:29:00Z");
    const after = new Date("2026-12-13T18:31:00Z");
    expect(await nextAccession(tx, before)).toBe("LS-261213-0001");
    expect(await nextAccession(tx, before)).toBe("LS-261213-0002");
    expect(await nextAccession(tx, after)).toBe("LS-261214-0001");
    expect(await nextAccession(tx, before)).toBe("LS-261213-0003");
  });

  it("carries on from the last number used", async () => {
    const tx = fakeCounter({ "261213": 41 });
    expect(await nextAccession(tx, new Date("2026-12-13T10:00:00Z"))).toBe("LS-261213-0042");
  });

  it("gives each tube its own digits-only barcode, which prints wide bars", () => {
    expect(barcodeFor("LS-261213-0042", 1)).toBe("261213004201");
    expect(barcodeFor("LS-261213-0042", 12)).toBe("261213004212");
  });
});
