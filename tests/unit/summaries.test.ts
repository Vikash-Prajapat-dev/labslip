import { describe, expect, it } from "vitest";
import { dayRange, istDay, sameResults, summariseTat, toCsv } from "@/lib/summaries";

describe("turnaround times", () => {
  const row = (code: string, minutes: number) => ({ code, name: `Test ${code}`, minutes });

  it("gives count, average, median and the time 90% were done within", () => {
    const rows = [10, 20, 30, 40, 50, 60, 70, 80, 90, 1000].map((m) => row("HB", m));
    expect(summariseTat(rows)).toEqual([
      { code: "HB", name: "Test HB", count: 10, average: 145, median: 55, p90: 90 },
    ]);
  });

  it("keeps tests apart, sorted by name", () => {
    expect(summariseTat([row("B", 5), row("A", 7)]).map((r) => [r.code, r.median, r.p90])).toEqual([
      ["A", 7, 7],
      ["B", 5, 5],
    ]);
  });
});

describe("date ranges are Indian days", () => {
  it("covers both days from midnight IST", () => {
    expect(dayRange("2026-12-01", "2026-12-02")).toEqual({
      from: "2026-12-01",
      to: "2026-12-02",
      gte: new Date("2026-11-30T18:30:00Z"),
      lt: new Date("2026-12-02T18:30:00Z"),
    });
  });

  it("defaults to the last 30 days, and ignores nonsense", () => {
    const now = new Date("2026-12-19T20:00:00Z"); // already the 20th in India
    expect(dayRange(undefined, "soon", now)).toMatchObject({ from: "2026-11-21", to: "2026-12-20" });
    expect(dayRange("2026-02-31", undefined, now)).toMatchObject({ from: "2026-11-21" });
  });

  it("names the Indian day of a moment", () => {
    expect(istDay(new Date("2026-12-01T19:00:00Z"))).toBe("2026-12-02");
  });
});

describe("CSV", () => {
  it("quotes what needs quoting", () => {
    expect(toCsv(["a", "b"], [["x,y", 'say "hi"']])).toBe('a,b\r\n"x,y","say ""hi"""\r\n');
  });

  it("stops a spreadsheet running typed text as a formula, but leaves numbers alone", () => {
    expect(toCsv(["v"], [["=1+1"], ["@x"], ["+cmd"], ["-3.5"], ["-x"]])).toBe(
      "v\r\n'=1+1\r\n'@x\r\n'+cmd\r\n-3.5\r\n'-x\r\n",
    );
  });
});

describe("is a printed report still current", () => {
  it("only if it shows exactly the latest results", () => {
    expect(sameResults(["a", "b"], ["b", "a"])).toBe(true);
    expect(sameResults(["a", "b"], ["a", "c"])).toBe(false);
    expect(sameResults(["a"], ["a", "b"])).toBe(false);
  });
});
