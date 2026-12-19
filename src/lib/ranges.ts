// Reference-range shape, age bounds and validation. Used by the forms, the API and the CSV import.

export const DAYS_PER_YEAR = 365;
export const DAYS_PER_MONTH = 30;
/** "No upper age limit" is stored as this. */
export const MAX_AGE_DAYS = 150 * DAYS_PER_YEAR;

export type RangeSexName = "M" | "F" | "ANY";

export type RangeInput = {
  sex: RangeSexName;
  ageMinDays: number;
  ageMaxDays: number;
  low: number | null;
  high: number | null;
  criticalLow: number | null;
  criticalHigh: number | null;
  text: string | null;
};

/**
 * Ages are typed as "30d", "6m" or "18y". A range runs from the first age up to,
 * but not including, the second. Returns null if the text is not an age.
 */
export function parseAge(input: string): number | null {
  const match = /^(\d{1,5})\s*([dmy])$/i.exec(input.trim());
  if (!match) return input.trim() === "0" ? 0 : null;
  const perUnit = { d: 1, m: DAYS_PER_MONTH, y: DAYS_PER_YEAR }[match[2].toLowerCase() as "d" | "m" | "y"];
  const days = Number(match[1]) * perUnit;
  return days <= MAX_AGE_DAYS ? days : null;
}

export function formatAge(days: number): string {
  if (days === 0) return "0d";
  if (days % DAYS_PER_YEAR === 0) return `${days / DAYS_PER_YEAR}y`;
  if (days % DAYS_PER_MONTH === 0) return `${days / DAYS_PER_MONTH}m`;
  return `${days}d`;
}

/** Turns the typed "from" and "up to below" ages into the stored inclusive day band. */
export function ageBand(from: string, below: string): { ageMinDays: number; ageMaxDays: number } | string {
  const ageMinDays = from.trim() === "" ? 0 : parseAge(from);
  if (ageMinDays === null) return `"${from}" is not an age. Use 30d, 6m or 18y.`;
  if (below.trim() === "") return { ageMinDays, ageMaxDays: MAX_AGE_DAYS };
  const end = parseAge(below);
  if (end === null) return `"${below}" is not an age. Use 30d, 6m or 18y.`;
  if (end <= ageMinDays) return "The upper age must be above the lower age.";
  return { ageMinDays, ageMaxDays: end - 1 };
}

/** The "up to below" text for a stored band; empty means no upper limit. */
export function formatUpperAge(ageMaxDays: number): string {
  return ageMaxDays >= MAX_AGE_DAYS ? "" : formatAge(ageMaxDays + 1);
}

/** Age on a given day (today by default), in days, from the age given when it was recorded. */
export function ageInDays(
  patient: { ageYears: number; ageMonths: number | null; ageRecordedAt: Date },
  now = new Date(),
): number {
  // Negative when the age was recorded after `now`. Under a day either way counts as none.
  const elapsed = Math.trunc((now.getTime() - patient.ageRecordedAt.getTime()) / 86_400_000);
  return Math.max(0, patient.ageYears * DAYS_PER_YEAR + (patient.ageMonths ?? 0) * DAYS_PER_MONTH + elapsed);
}

/** Short form for labels and lists: "34y", or "7m" for a baby. */
export function shortAge(days: number): string {
  if (days >= 2 * DAYS_PER_YEAR) return `${Math.floor(days / DAYS_PER_YEAR)}y`;
  if (days >= DAYS_PER_MONTH) return `${Math.floor(days / DAYS_PER_MONTH)}m`;
  return `${days}d`;
}

/** Every problem with a test's set of ranges, as sentences. Empty means valid. */
export function rangeProblems(ranges: RangeInput[]): string[] {
  const problems: string[] = [];
  ranges.forEach((r, i) => {
    const row = `Range ${i + 1}`;
    if (r.ageMinDays < 0 || r.ageMinDays > r.ageMaxDays) problems.push(`${row}: the ages are the wrong way round.`);
    const limits = [r.criticalLow, r.low, r.high, r.criticalHigh].filter((v) => v !== null);
    if (limits.length === 0 && !r.text) problems.push(`${row}: give a limit or an expected text.`);
    if (limits.some((v, k) => k > 0 && v < limits[k - 1])) {
      problems.push(`${row}: limits must run critical low ≤ low ≤ high ≤ critical high.`);
    }
    for (let j = i + 1; j < ranges.length; j++) {
      const other = ranges[j];
      const sameSex = r.sex === other.sex || r.sex === "ANY" || other.sex === "ANY";
      const sameAge = r.ageMinDays <= other.ageMaxDays && other.ageMinDays <= r.ageMaxDays;
      if (sameSex && sameAge) problems.push(`Ranges ${i + 1} and ${j + 1} cover the same sex and age.`);
    }
  });
  return problems;
}
