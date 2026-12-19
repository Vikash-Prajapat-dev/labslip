// Which reference range applies, what flag a result gets, and the delta check.
// Pure functions: the server stores what they say, and the worklist previews it.
import type { RangeInput } from "./ranges";

export type FlagName = "NORMAL" | "LOW" | "HIGH" | "CRITICAL" | "ABNORMAL";
export type PatientSex = "M" | "F" | "O";

/** A change larger than this since the patient's last result is worth a second look. */
export const DELTA_PERCENT = 30;

/** The range for this sex and age. A range for the patient's own sex beats one for ANY. */
export function selectRange<T extends RangeInput>(ranges: T[], sex: PatientSex, ageDays: number): T | null {
  const inBand = ranges.filter((r) => ageDays >= r.ageMinDays && ageDays <= r.ageMaxDays);
  return inBand.find((r) => r.sex === sex) ?? inBand.find((r) => r.sex === "ANY") ?? null;
}

/** A number as a technician types it: "12.5", "<0.01" or ">1000". Null for anything else. */
export function readValue(input: string): { num: number; bound: "" | "<" | ">" } | null {
  const match = /^([<>])?\s*(-?\d{1,8}(?:\.\d{1,4})?)$/.exec(input.trim());
  if (!match) return null;
  const num = Number(match[2]);
  return Math.abs(num) < 1e8 ? { num, bound: (match[1] ?? "") as "" | "<" | ">" } : null;
}

const hasLimits = (r: RangeInput) => [r.low, r.high, r.criticalLow, r.criticalHigh].some((v) => v !== null);

export function isNumericTest(test: { unit: string; ranges: RangeInput[] }): boolean {
  if (test.ranges.some(hasLimits)) return true;
  if (test.ranges.some((r) => r.text)) return false;
  return test.unit !== "";
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Null means "cannot say": it is never shown as normal. A value equal to a limit is inside it. */
export function flagFor(value: string, range: RangeInput | null): FlagName | null {
  if (!range) return null;
  if (!hasLimits(range)) {
    if (!range.text) return null;
    return same(value, range.text) ? "NORMAL" : "ABNORMAL";
  }
  const read = readValue(value);
  if (!read) return null;
  const { num, bound } = read;
  const { low, high, criticalLow, criticalHigh } = range;

  if (bound === "<") {
    // The true value is somewhere below `num`: only flag what is certain.
    if (criticalLow !== null && num <= criticalLow) return "CRITICAL";
    if (low !== null && num <= low) return "LOW";
    const top = high ?? criticalHigh ?? Infinity;
    return low === null && criticalLow === null && num <= top ? "NORMAL" : null;
  }
  if (bound === ">") {
    if (criticalHigh !== null && num >= criticalHigh) return "CRITICAL";
    if (high !== null && num >= high) return "HIGH";
    const bottom = low ?? criticalLow ?? -Infinity;
    return high === null && criticalHigh === null && num >= bottom ? "NORMAL" : null;
  }
  if ((criticalLow !== null && num < criticalLow) || (criticalHigh !== null && num > criticalHigh)) {
    return "CRITICAL";
  }
  if (low !== null && num < low) return "LOW";
  if (high !== null && num > high) return "HIGH";
  return "NORMAL";
}

/** The reference range as printed beside a result. */
export function rangeLabel(range: RangeInput | null): string | null {
  if (!range) return null;
  if (range.low !== null && range.high !== null) return `${range.low} - ${range.high}`;
  if (range.high !== null) return `< ${range.high}`;
  if (range.low !== null) return `> ${range.low}`;
  return range.text;
}

/** Everything stored with a result, worked out from what was typed. */
export function evaluate(
  test: { unit: string; ranges: RangeInput[] },
  sex: PatientSex,
  ageDays: number,
  typed: string,
) {
  const valueText = typed.trim();
  const numeric = isNumericTest(test);
  const read = numeric ? readValue(valueText) : null;
  if (numeric && !read) return { error: `"${valueText}" is not a number. Type 12.5, <0.01 or >1000.` };
  const range = selectRange(test.ranges, sex, ageDays);
  return {
    valueText,
    valueNum: read && !read.bound ? read.num : null,
    flag: flagFor(valueText, range),
    unit: test.unit,
    refText: rangeLabel(range),
  };
}

/** Compares a result with the patient's previous one for the same test. */
export function delta(
  current: { valueText: string; unit: string },
  previous: { valueText: string; unit: string },
): { percent: number | null; alert: boolean } {
  const unknown = { percent: null, alert: false };
  if (current.unit !== previous.unit) return unknown;
  const now = readValue(current.valueText);
  const then = readValue(previous.valueText);
  if (!now && !then) return { percent: null, alert: !same(current.valueText, previous.valueText) };
  if (!now || !then || now.bound || then.bound || then.num === 0) return unknown;
  const percent = Math.round(((now.num - then.num) / Math.abs(then.num)) * 100);
  return { percent, alert: Math.abs(percent) > DELTA_PERCENT };
}
