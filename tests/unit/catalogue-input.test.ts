import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCatalogueCsv } from "@/lib/csv-import";
import { ageBand, formatUpperAge, MAX_AGE_DAYS, rangeProblems, type RangeInput } from "@/lib/ranges";
import { createLimiter } from "@/lib/rate-limit";
import { normalisePhone } from "@/lib/schemas";

const range = (over: Partial<RangeInput>): RangeInput => ({
  sex: "ANY",
  ageMinDays: 0,
  ageMaxDays: MAX_AGE_DAYS,
  low: 1,
  high: 2,
  criticalLow: null,
  criticalHigh: null,
  text: null,
  ...over,
});

describe("age bands", () => {
  it("runs up to, but not including, the second age", () => {
    expect(ageBand("30d", "6y")).toEqual({ ageMinDays: 30, ageMaxDays: 6 * 365 - 1 });
    expect(ageBand("18y", "")).toEqual({ ageMinDays: 6570, ageMaxDays: MAX_AGE_DAYS });
    expect(formatUpperAge(6 * 365 - 1)).toBe("6y");
    expect(formatUpperAge(MAX_AGE_DAYS)).toBe("");
  });

  it("explains bad input", () => {
    expect(ageBand("ten", "")).toContain("not an age");
    expect(ageBand("18y", "18y")).toContain("above");
  });
});

describe("range problems", () => {
  it("accepts bands that meet without overlapping", () => {
    expect(rangeProblems([range({ ageMaxDays: 29 }), range({ ageMinDays: 30 })])).toEqual([]);
    expect(rangeProblems([range({ sex: "M" }), range({ sex: "F" })])).toEqual([]);
  });

  it.each([
    ["an ANY range over a male range", [range({}), range({ sex: "M" })]],
    ["limits out of order", [range({ low: 5, high: 2 })]],
    ["critical low above low", [range({ criticalLow: 3 })]],
    ["no limit and no text", [range({ low: null, high: null })]],
  ])("rejects %s", (_, ranges) => {
    expect(rangeProblems(ranges)).not.toEqual([]);
  });
});

describe("CSV import", () => {
  const header = "code,name,department,sample_type,unit,sex,age_from,age_below,low,high";

  it("reads the sample file offered for download", () => {
    const { tests, errors } = parseCatalogueCsv(readFileSync("public/catalogue-template.csv", "utf8"));
    expect(errors).toEqual([]);
    expect(tests.map((t) => [t.code, t.ranges?.length])).toEqual([
      ["HB", 4],
      ["UPRO", 1],
    ]);
    expect(tests[0].pricePaise).toBe(12000);
  });

  it("copes with Excel's byte order mark, capitals and quoted commas", () => {
    const { tests, errors } = parseCatalogueCsv(
      '\uFEFFCode,Name,Department,Sample_Type\r\nabc,"Sugar, fasting",biochemistry,serum\r\n',
    );
    expect(errors).toEqual([]);
    expect(tests).toEqual([{ code: "ABC", name: "Sugar, fasting", department: "BIOCHEMISTRY", sampleType: "SERUM" }]);
  });

  it("leaves out what the file does not mention, so nothing is blanked", () => {
    const [test] = parseCatalogueCsv("code,name,department,sample_type\nHB,Hb,HAEMATOLOGY,EDTA_BLOOD").tests;
    expect(test).not.toHaveProperty("unit");
    expect(test).not.toHaveProperty("ranges");
  });

  it.each([
    ["a missing column", "code,name\nHB,Hb", "Missing column"],
    ["a misspelt column", `${header},hgih\n`, "Unknown column"],
    ["a wrong department", `${header}\nHB,Hb,BLOOD,SERUM,,,,,1,2`, "department must be one of"],
    ["a bad number", `${header}\nHB,Hb,URINE,URINE,,,,,abc,2`, "not a usable number"],
    ["overlapping ranges", `${header}\nHB,Hb,URINE,URINE,,,,,1,2\nHB,,,,,M,,,1,2`, "same sex and age"],
    ["rows that disagree", `${header}\nHB,Hb,URINE,URINE,,M,,,1,2\nHB,Other,,,,F,,,1,2`, "differs from row 2"],
    ["a non UTF-8 file", `${header}\nHB,Hb,URINE,URINE,\uFFFDg,,,,1,2`, "not UTF-8"],
  ])("rejects %s and imports nothing", (_, csv, message) => {
    const { tests, errors } = parseCatalogueCsv(csv);
    expect(errors.join(" ")).toContain(message);
    expect(tests).toEqual([]);
  });
});

describe("login helpers", () => {
  it("reads a phone number however it is typed", () => {
    for (const typed of ["9000000001", "+91 90000 00001", "090000-00001"]) {
      expect(normalisePhone(typed)).toBe("9000000001");
    }
  });

  it("blocks after five failures until the window has passed", () => {
    const limiter = createLimiter(5, 1000);
    for (let i = 0; i < 5; i++) limiter.fail("a", 0);
    expect(limiter.blocked("a", 999)).toBe(true);
    expect(limiter.blocked("b", 999)).toBe(false);
    expect(limiter.blocked("a", 1000)).toBe(false);
  });
});
