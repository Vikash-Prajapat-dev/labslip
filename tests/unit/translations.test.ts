// Every screen text must exist in Hindi as well as English.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { translateError } from "@/i18n/errors";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";

function flatten(node: object, prefix = ""): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string" ? [[prefix + key, value] as [string, string]] : flatten(value, `${prefix}${key}.`),
  );
}
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort();

describe("messages", () => {
  const english = new Map(flatten(en));
  const hindi = new Map(flatten(hi));

  it("has the same keys in both languages", () => {
    expect([...hindi.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it("uses the same placeholders in both languages", () => {
    for (const [key, text] of english) expect(placeholders(hindi.get(key) ?? ""), key).toEqual(placeholders(text));
  });
});

describe("server messages", () => {
  const root = new URL("../../src/", import.meta.url);
  const sources = ["lib/", "app/api/"].flatMap((folder) =>
    readdirSync(new URL(folder, root), { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".ts"))
      .map((file) => readFileSync(new URL(folder + file.replaceAll("\\", "/"), root), "utf8")),
  );
  // Plain quoted messages given to HttpError, apiError and the Zod rules.
  const found = sources.flatMap((source) =>
    [
      ...source.matchAll(/(?:HttpError\(\s*\d+,\s*"\w+",|apiError\(\s*\d+,\s*"\w+",)\s*"([^"]+)"/g),
      ...source.matchAll(/(?:\.(?:min|max)\([\d_]+,|\.regex\(\/.*\/,|\.refine\(.*,)\s*"([^"]+)"\)/g),
      ...source.matchAll(/z\.(?:literal|enum)\(\w+,\s*"([^"]+)"\)/g),
    ].map((match) => match[1]),
  );

  it("finds the messages in the source", () => {
    expect(found.length).toBeGreaterThan(35);
  });

  // The health check is read by Docker, not by people.
  it.each([...new Set(found)].filter((m) => m !== "Database is not reachable"))("translates %s", (message) => {
    expect(translateError(message, "hi")).toMatch(/[ऀ-ॿ]/);
    expect(translateError(message, "en")).toBe(message);
  });

  it("translates messages that carry a value, and several in one line", () => {
    expect(translateError('Row 3: "x" is not an age. Use 30d, 6m or 18y.', "hi")).toBe(
      'पंक्ति 3: "x" आयु नहीं है। 30d, 6m या 18y लिखें।',
    );
    expect(translateError("Patient name is required Pick at least one test or panel", "hi")).not.toMatch(/[a-z]{3}/);
  });
});
