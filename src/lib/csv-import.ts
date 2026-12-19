// Reads a catalogue CSV: one row per reference range, rows with the same code belong to one test.
// Pure: it never touches the database. See public/catalogue-template.csv.
import Papa from "papaparse";
import { ageBand, rangeProblems, type RangeInput } from "./ranges";
import { DEPARTMENTS, SAMPLE_TYPES, testCreateSchema } from "./schemas";

export const CSV_COLUMNS = [
  "code",
  "name",
  "department",
  "sample_type",
  "unit",
  "decimals",
  "method",
  "price_rupees",
  "sex",
  "age_from",
  "age_below",
  "low",
  "high",
  "critical_low",
  "critical_high",
  "text",
] as const;
type Column = (typeof CSV_COLUMNS)[number];
type Row = Partial<Record<Column, string>>;

const REQUIRED: Column[] = ["code", "name", "department", "sample_type"];
const TEST_COLUMNS: Column[] = ["name", "department", "sample_type", "unit", "decimals", "method", "price_rupees"];
const RANGE_COLUMNS: Column[] = ["sex", "age_from", "age_below", "low", "high", "critical_low", "critical_high", "text"];
const MAX_ROWS = 3000;

/** Only the columns present in the file, so an import never blanks what it does not mention. */
export type ImportedTest = {
  code: string;
  name: string;
  department: (typeof DEPARTMENTS)[number];
  sampleType: (typeof SAMPLE_TYPES)[number];
  unit?: string;
  decimals?: number;
  method?: string | null;
  pricePaise?: number | null;
  /** Undefined when the file gives no ranges for this test: existing ones are kept. */
  ranges?: RangeInput[];
};

export type ImportResult = { tests: ImportedTest[]; errors: string[] };

function number(row: Row, column: Column, errors: string[], line: number): number | null {
  const raw = row[column] ?? "";
  if (raw === "") return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || Math.abs(value) >= 1e8) {
    errors.push(`Row ${line}: ${column} "${raw}" is not a usable number.`);
    return null;
  }
  return value;
}

function readRange(row: Row, line: number, errors: string[]): RangeInput | undefined {
  if (RANGE_COLUMNS.every((c) => !row[c])) return undefined;

  const sex = (row.sex || "ANY").toUpperCase();
  if (sex !== "M" && sex !== "F" && sex !== "ANY") {
    errors.push(`Row ${line}: sex "${row.sex}" must be M, F or ANY.`);
    return undefined;
  }
  const band = ageBand(row.age_from ?? "", row.age_below ?? "");
  if (typeof band === "string") {
    errors.push(`Row ${line}: ${band}`);
    return undefined;
  }
  return {
    sex,
    ...band,
    low: number(row, "low", errors, line),
    high: number(row, "high", errors, line),
    criticalLow: number(row, "critical_low", errors, line),
    criticalHigh: number(row, "critical_high", errors, line),
    text: row.text || null,
  };
}

export function parseCatalogueCsv(csv: string): ImportResult {
  const errors: string[] = [];
  const fail = (message: string): ImportResult => ({ tests: [], errors: [message] });
  // Excel's plain "CSV" format is not UTF-8 and would turn µ into a broken character.
  if (csv.includes("\uFFFD")) return fail('The file is not UTF-8. In Excel, save it as "CSV UTF-8".');

  const parsed = Papa.parse<Row>(csv.replace(/^\uFEFF/, ""), {
    header: true,
    delimiter: ",",
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim().toLowerCase(),
    transform: (v) => v.trim(),
  });
  const headers = parsed.meta.fields ?? [];
  const missing = REQUIRED.filter((c) => !headers.includes(c));
  if (missing.length) return fail(`Missing column(s): ${missing.join(", ")}.`);
  const unknown = headers.filter((h) => !(CSV_COLUMNS as readonly string[]).includes(h));
  if (unknown.length) return fail(`Unknown column(s): ${unknown.join(", ")}.`);
  if (parsed.data.length === 0) return fail("The file has no rows.");
  if (parsed.data.length > MAX_ROWS) return fail(`The file has more than ${MAX_ROWS} rows.`);
  for (const e of parsed.errors) errors.push(`Row ${(e.row ?? 0) + 2}: ${e.message}.`);

  const groups = new Map<string, { row: Row; line: number }[]>();
  parsed.data.forEach((row, index) => {
    const line = index + 2; // 1 is the header
    const code = (row.code ?? "").toUpperCase();
    if (!code) errors.push(`Row ${line}: code is empty.`);
    else groups.set(code, [...(groups.get(code) ?? []), { row, line }]);
  });

  const tests: ImportedTest[] = [];
  for (const [code, rows] of groups) {
    const [{ row: first, line }] = rows;
    // Later rows of a test may leave the test columns blank, but must not contradict the first.
    for (const other of rows.slice(1)) {
      for (const column of TEST_COLUMNS) {
        const value = other.row[column];
        if (value && value !== first[column]) {
          errors.push(`Row ${other.line}: ${column} differs from row ${line} for ${code}.`);
        }
      }
    }

    const has = (column: Column) => headers.includes(column);
    const price = number(first, "price_rupees", errors, line);
    const checked = testCreateSchema.safeParse({
      code,
      name: first.name ?? "",
      department: (first.department ?? "").toUpperCase(),
      sampleType: (first.sample_type ?? "").toUpperCase(),
      unit: first.unit ?? "",
      decimals: number(first, "decimals", errors, line) ?? 0,
      method: first.method || null,
      pricePaise: price === null ? null : Math.round(price * 100),
    });
    if (!checked.success) {
      for (const issue of checked.error.issues) {
        const column = issue.path.join(".");
        const hint =
          column === "department"
            ? `department must be one of ${DEPARTMENTS.join(", ")}`
            : column === "sampleType"
              ? `sample_type must be one of ${SAMPLE_TYPES.join(", ")}`
              : `${column}: ${issue.message}`;
        errors.push(`Row ${line}: ${hint}.`);
      }
      continue;
    }

    const ranges = rows.map((r) => readRange(r.row, r.line, errors)).filter((r) => r !== undefined);
    for (const problem of rangeProblems(ranges)) errors.push(`${code}: ${problem}`);

    const { name, department, sampleType, unit, decimals, method, pricePaise } = checked.data;
    tests.push({
      code,
      name,
      department,
      sampleType,
      ...(has("unit") && { unit }),
      ...(has("decimals") && { decimals }),
      ...(has("method") && { method }),
      ...(has("price_rupees") && { pricePaise }),
      ...(ranges.length > 0 && { ranges }),
    });
  }
  return { tests: errors.length ? [] : tests, errors };
}
