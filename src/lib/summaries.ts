// Pure calculations behind the reports screen, the CSV export and report checking.

export type TatRow = { code: string; name: string; minutes: number };

/** Per test: how many, the average, the median and the time 90% were done within (nearest rank). */
export function summariseTat(rows: TatRow[]) {
  const byTest = new Map<string, TatRow[]>();
  for (const row of rows) byTest.set(row.code, [...(byTest.get(row.code) ?? []), row]);

  return [...byTest.values()]
    .map((group) => {
      const times = group.map((r) => r.minutes).sort((a, b) => a - b);
      const count = times.length;
      const middle = Math.floor(count / 2);
      return {
        code: group[0].code,
        name: group[0].name,
        count,
        average: Math.round(times.reduce((sum, m) => sum + m, 0) / count),
        median: Math.round(count % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2),
        p90: times[Math.ceil(count * 0.9) - 1],
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

const DAY_MS = 86_400_000;

/** The date in India, as yyyy-mm-dd. */
export const istDay = (at: Date) => new Date(at.getTime() + 330 * 60_000).toISOString().slice(0, 10);

const isDay = (text: string | null | undefined): text is string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text ?? "")) return false;
  const at = new Date(`${text}T00:00:00Z`);
  // Refuses dates such as 31 February, which would roll over.
  return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(text!);
};

/** The moments covered by two Indian dates, both included. Missing or bad dates mean the last 30 days. */
export function dayRange(from?: string | null, to?: string | null, now = new Date()) {
  const last = isDay(to) ? to : istDay(now);
  const first = isDay(from) ? from : istDay(new Date(Date.parse(`${last}T00:00:00+05:30`) - 29 * DAY_MS));
  return {
    from: first,
    to: last,
    gte: new Date(`${first}T00:00:00+05:30`),
    lt: new Date(Date.parse(`${last}T00:00:00+05:30`) + DAY_MS),
  };
}

function cell(value: string | number | null) {
  let text = value === null ? "" : String(value);
  // A spreadsheet would run these as formulas. A plain negative number is left as it is.
  if (/^[=+@\t\r]/.test(text) || (text.startsWith("-") && !/^-\d+(\.\d+)?$/.test(text))) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(header: string[], rows: (string | number | null)[][]) {
  return [header, ...rows].map((row) => `${row.map(cell).join(",")}\r\n`).join("");
}

/** A report is current while it shows exactly the latest result of every test. */
export function sameResults(a: string[], b: string[]) {
  const set = new Set(a);
  return a.length === b.length && b.every((id) => set.has(id));
}
