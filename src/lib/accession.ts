// Accession numbers, per day of the lab (Indian time). No imports: the seed script uses this too.

/** yymmdd in Indian time. */
export function labDay(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get("year")}${get("month")}${get("day")}`;
}

export function formatAccession(day: string, sequence: number): string {
  return `LS-${day}-${String(sequence).padStart(4, "0")}`;
}

/** What the barcode on a tube holds: the accession digits and a two-digit tube number. */
export function barcodeFor(accessionNo: string, tube: number): string {
  return `${accessionNo.replace(/\D/g, "")}${String(tube).padStart(2, "0")}`;
}

type CounterClient = {
  accessionCounter: {
    upsert(args: {
      where: { day: string };
      create: { day: string; last: number };
      update: { last: { increment: number } };
    }): PromiseLike<{ last: number }>;
  };
};

/**
 * Takes the next number. Call it inside the transaction that creates the order: the
 * database then makes simultaneous orders queue, and a number is never used twice.
 */
export async function nextAccession(tx: CounterClient, now = new Date()): Promise<string> {
  const day = labDay(now);
  const { last } = await tx.accessionCounter.upsert({
    where: { day },
    create: { day, last: 1 },
    update: { last: { increment: 1 } },
  });
  return formatAccession(day, last);
}
