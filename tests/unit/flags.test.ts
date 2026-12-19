import { describe, expect, it } from "vitest";
import { delta, evaluate, flagFor, isNumericTest, rangeLabel, readValue, selectRange } from "@/lib/flags";
import { ageInDays, MAX_AGE_DAYS, type RangeInput } from "@/lib/ranges";

const range = (over: Partial<RangeInput> = {}): RangeInput => ({
  sex: "ANY",
  ageMinDays: 0,
  ageMaxDays: MAX_AGE_DAYS,
  low: null,
  high: null,
  criticalLow: null,
  criticalHigh: null,
  text: null,
  ...over,
});

const ADULT = 18 * 365;

describe("choosing the reference range", () => {
  const child = range({ ageMaxDays: ADULT - 1, low: 11 });
  const man = range({ sex: "M", ageMinDays: ADULT, low: 13 });
  const woman = range({ sex: "F", ageMinDays: ADULT, low: 12 });
  const ranges = [child, man, woman];

  it.each([
    ["M", ADULT - 1, child],
    ["F", 0, child],
    ["M", ADULT, man],
    ["F", ADULT, woman],
    ["O", 100, child],
  ] as const)("sex %s at %i days", (sex, days, expected) => {
    expect(selectRange(ranges, sex, days)).toBe(expected);
  });

  it("gives an 'other' patient no sex-specific range", () => {
    expect(selectRange(ranges, "O", ADULT)).toBeNull();
  });
});

describe("flags at the boundaries", () => {
  const hb = range({ low: 13, high: 17, criticalLow: 7, criticalHigh: 20 });

  it.each([
    ["6.9", "CRITICAL"],
    ["7", "LOW"],
    ["12.9", "LOW"],
    ["13", "NORMAL"],
    ["17", "NORMAL"],
    ["17.1", "HIGH"],
    ["20", "HIGH"],
    ["20.1", "CRITICAL"],
  ])("haemoglobin %s is %s", (value, flag) => {
    expect(flagFor(value, hb)).toBe(flag);
  });

  it("works with one limit only", () => {
    expect(flagFor("201", range({ high: 200 }))).toBe("HIGH");
    expect(flagFor("5", range({ high: 200 }))).toBe("NORMAL");
    expect(flagFor("39", range({ low: 40 }))).toBe("LOW");
  });

  it("has no flag without a range, never 'normal'", () => {
    expect(flagFor("5", null)).toBeNull();
    expect(flagFor("Reactive", null)).toBeNull();
  });
});

describe("'less than' and 'more than' results", () => {
  const tsh = range({ low: 0.4, high: 4, criticalLow: 0.05 });

  it.each([
    ["<0.01", tsh, "CRITICAL"],
    ["<0.3", tsh, "LOW"],
    ["<3", tsh, null],
    [">100", tsh, "HIGH"],
    [">2", tsh, null],
    ["<5", range({ high: 6 }), "NORMAL"],
    [">60", range({ low: 40 }), "NORMAL"],
    [">30", range({ high: 10, criticalHigh: 20 }), "CRITICAL"],
  ])("%s", (value, against, flag) => {
    expect(flagFor(value as string, against as RangeInput)).toBe(flag);
  });
});

describe("text results", () => {
  const negative = range({ text: "Negative" });

  it("is normal when it matches the expected text, whatever the case", () => {
    expect(flagFor(" negative ", negative)).toBe("NORMAL");
  });

  it("is abnormal otherwise", () => {
    expect(flagFor("Positive", negative)).toBe("ABNORMAL");
  });
});

describe("what counts as a number", () => {
  it("reads plain, signed and bounded numbers", () => {
    expect(readValue("12.5")).toEqual({ num: 12.5, bound: "" });
    expect(readValue("-3")).toEqual({ num: -3, bound: "" });
    expect(readValue("< 0.01")).toEqual({ num: 0.01, bound: "<" });
  });

  it.each(["1O.5", "12,5", "1,50,000", "12 g/dL", "", "1e3", "999999999"])("refuses %j", (value) => {
    expect(readValue(value)).toBeNull();
  });

  it("tells numeric tests from text tests", () => {
    expect(isNumericTest({ unit: "", ranges: [range({ low: 4.6 })] })).toBe(true);
    expect(isNumericTest({ unit: "", ranges: [range({ text: "Clear" })] })).toBe(false);
    expect(isNumericTest({ unit: "mg/dL", ranges: [] })).toBe(true);
    expect(isNumericTest({ unit: "", ranges: [] })).toBe(false);
  });
});

describe("evaluating a typed result", () => {
  const test = { unit: "g/dL", ranges: [range({ sex: "M", low: 13, high: 17 })] };

  it("keeps the unit, range text and flag", () => {
    expect(evaluate(test, "M", 9000, " 12.0 ")).toEqual({
      valueText: "12.0",
      valueNum: 12,
      flag: "LOW",
      unit: "g/dL",
      refText: "13 - 17",
    });
  });

  it("refuses text where a number is expected", () => {
    expect(evaluate(test, "M", 9000, "1O.5")).toEqual({ error: expect.stringContaining("number") });
  });

  it("stores no flag when no range applies", () => {
    expect(evaluate(test, "F", 9000, "12")).toMatchObject({ flag: null, refText: null });
  });

  it("stores a 'less than' result as text only", () => {
    expect(evaluate(test, "M", 9000, "<2")).toMatchObject({ valueText: "<2", valueNum: null, flag: "LOW" });
  });

  it("writes the range as the report will show it", () => {
    expect(rangeLabel(range({ high: 200 }))).toBe("< 200");
    expect(rangeLabel(range({ low: 40 }))).toBe("> 40");
    expect(rangeLabel(range({ text: "Negative" }))).toBe("Negative");
    expect(rangeLabel(null)).toBeNull();
  });
});

describe("delta check", () => {
  const value = (valueText: string, unit = "g/dL") => ({ valueText, unit });

  it("alerts on a change of more than 30 percent either way", () => {
    expect(delta(value("13.1"), value("10"))).toEqual({ percent: 31, alert: true });
    expect(delta(value("6.9"), value("10"))).toEqual({ percent: -31, alert: true });
    expect(delta(value("13"), value("10"))).toEqual({ percent: 30, alert: false });
  });

  it("cannot compare different units, bounds or zero", () => {
    expect(delta(value("100", "mg/dL"), value("5", "mmol/L"))).toEqual({ percent: null, alert: false });
    expect(delta(value("<1"), value("10"))).toEqual({ percent: null, alert: false });
    expect(delta(value("5"), value("0"))).toEqual({ percent: null, alert: false });
  });

  it("alerts when a text result changes", () => {
    expect(delta(value("Reactive", ""), value("Non-reactive", ""))).toEqual({ percent: null, alert: true });
    expect(delta(value("clear", ""), value("Clear", ""))).toEqual({ percent: null, alert: false });
  });
});

describe("age at the time of the sample", () => {
  const patient = { ageYears: 18, ageMonths: null, ageRecordedAt: new Date("2026-06-01T00:00:00Z") };

  it("counts back as well as forward from when the age was recorded", () => {
    expect(ageInDays(patient, new Date("2026-06-11T00:00:00Z"))).toBe(ADULT + 10);
    // The age was updated at a later visit; an older order still gets the age of its own day.
    expect(ageInDays(patient, new Date("2026-05-22T00:00:00Z"))).toBe(ADULT - 10);
  });
});
