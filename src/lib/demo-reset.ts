// The nightly wipe of the public demo. It deletes every row, so it has two locks: DEMO_MODE,
// and a mark that the seed only puts on a database that was empty when the demo was set up.
import { seed } from "../../prisma/seed-data/run";
import { db } from "./db";
import { isDemo } from "./demo";

/** Triggers that keep results and the audit log from ever being removed in a real lab. */
const KEPT = ["result", "audit_log"];

export async function resetDemo(): Promise<"reset" | "refused"> {
  if (!isDemo() || !process.env.SEED_PASSWORD?.trim()) return "refused";
  const lab = await db.lab.findUnique({ where: { id: "lab" } });
  if ((lab?.settings as { demo?: unknown } | null)?.demo !== true) return "refused";

  await db.$transaction(
    async (tx) => {
      const tables = await tx.$queryRaw<{ tablename: string }[]>`
        SELECT tablename FROM pg_tables
        WHERE schemaname = current_schema() AND tablename <> '_prisma_migrations'`;
      for (const table of KEPT) await tx.$executeRawUnsafe(`ALTER TABLE "${table}" DISABLE TRIGGER USER`);
      await tx.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")}`);
      for (const table of KEPT) await tx.$executeRawUnsafe(`ALTER TABLE "${table}" ENABLE TRIGGER USER`);
      // Put the mark back at once, so a reseed that fails half way can be run again.
      await tx.lab.create({
        data: {
          id: "lab",
          name: lab!.name,
          address: lab!.address,
          registrationNo: lab!.registrationNo,
          reportFooter: lab!.reportFooter,
          settings: { demo: true },
        },
      });
    },
    { timeout: 30_000 },
  );
  await seed(db);
  return "reset";
}
