import { describe, expect, it } from "vitest";
import { canMove, orderStatus, STATUSES, type StatusName } from "@/lib/workflow";

// Every allowed move. Anything not listed here must be refused.
const ALLOWED: [StatusName, StatusName][] = [
  ["ORDERED", "COLLECTED"],
  ["ORDERED", "REJECTED"],
  ["COLLECTED", "RECEIVED"],
  ["COLLECTED", "REJECTED"],
  ["RECEIVED", "IN_PROCESS"],
  ["RECEIVED", "REJECTED"],
  ["IN_PROCESS", "RESULTED"],
  ["IN_PROCESS", "REJECTED"],
  ["RESULTED", "VERIFIED"],
  ["VERIFIED", "DELIVERED"],
  // A correction has to be verified again.
  ["VERIFIED", "RESULTED"],
  ["DELIVERED", "RESULTED"],
  // Recollection: the test goes onto a new tube.
  ["REJECTED", "ORDERED"],
];

describe("status moves", () => {
  const pairs = STATUSES.flatMap((from) => STATUSES.map((to) => [from, to] as const));

  it.each(pairs)("%s to %s", (from, to) => {
    expect(canMove(from, to)).toBe(ALLOWED.some(([a, b]) => a === from && b === to));
  });
});

describe("order status", () => {
  it("is that of the test furthest behind", () => {
    expect(orderStatus(["RECEIVED", "COLLECTED", "VERIFIED"])).toBe("COLLECTED");
    expect(orderStatus(["VERIFIED", "VERIFIED"])).toBe("VERIFIED");
  });

  it("is in process once some received tests have results and others do not", () => {
    expect(orderStatus(["RESULTED", "RECEIVED"])).toBe("IN_PROCESS");
    expect(orderStatus(["VERIFIED", "IN_PROCESS"])).toBe("IN_PROCESS");
    expect(orderStatus(["RESULTED", "VERIFIED"])).toBe("RESULTED");
  });

  it("shows a rejection until the sample is collected again", () => {
    expect(orderStatus(["VERIFIED", "REJECTED"])).toBe("REJECTED");
  });
});
