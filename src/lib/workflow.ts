// The only place that says which status moves are allowed. Everything else is refused.

export const STATUSES = [
  "ORDERED",
  "COLLECTED",
  "RECEIVED",
  "IN_PROCESS",
  "RESULTED",
  "VERIFIED",
  "DELIVERED",
  "REJECTED",
] as const;
export type StatusName = (typeof STATUSES)[number];

const MOVES: Record<StatusName, readonly StatusName[]> = {
  ORDERED: ["COLLECTED", "REJECTED"],
  COLLECTED: ["RECEIVED", "REJECTED"],
  RECEIVED: ["IN_PROCESS", "REJECTED"],
  IN_PROCESS: ["RESULTED", "REJECTED"],
  RESULTED: ["VERIFIED"],
  // Back to RESULTED when a result is corrected.
  VERIFIED: ["DELIVERED", "RESULTED"],
  DELIVERED: ["RESULTED"],
  // Only by recollecting on a new tube.
  REJECTED: ["ORDERED"],
};

export function canMove(from: StatusName, to: StatusName): boolean {
  return MOVES[from].includes(to);
}

/** An order is as far along as its slowest test; a rejection needs attention first. */
export function orderStatus(tests: StatusName[]): StatusName {
  if (tests.includes("REJECTED")) return "REJECTED";
  const places = tests.map((status) => STATUSES.indexOf(status));
  const slowest = STATUSES[Math.min(...places)];
  // Part of the tube is done: the lab is working on it.
  const started = places.some((place) => place > STATUSES.indexOf("RECEIVED"));
  return slowest === "RECEIVED" && started ? "IN_PROCESS" : slowest;
}
