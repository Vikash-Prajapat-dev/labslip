import { HttpError, readBody, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { parseCatalogueCsv } from "@/lib/csv-import";
import { db } from "@/lib/db";
import { ADMIN_ONLY } from "@/lib/roles";
import { importSchema } from "@/lib/schemas";

// With dryRun the file is only checked. Otherwise everything is saved, or nothing.
export const POST = route(ADMIN_ONLY, async ({ request, user }) => {
  const { csv, dryRun } = await readBody(request, importSchema);
  const { tests, errors } = parseCatalogueCsv(csv);
  if (errors.length) {
    if (dryRun) return { created: 0, updated: 0, errors, saved: false };
    throw new HttpError(400, "invalid_csv", errors.slice(0, 20).join(" "));
  }

  const found = await db.test.findMany({
    where: { code: { in: tests.map((t) => t.code) } },
    select: { code: true },
  });
  const existing = new Set(found.map((t) => t.code));
  const summary = { created: tests.length - existing.size, updated: existing.size, errors };
  if (dryRun) return { ...summary, saved: false };

  await db.$transaction(
    async (tx) => {
      for (const { ranges, ...data } of tests) {
        await tx.test.upsert({
          where: { code: data.code },
          create: { ...data, ranges: { create: ranges ?? [] } },
          update: { ...data, ...(ranges && { ranges: { deleteMany: {}, create: ranges } }) },
        });
      }
      await audit(tx, {
        actorUserId: user.id,
        action: "catalogue.import",
        entity: "Test",
        entityId: "csv",
        meta: { codes: tests.map((t) => t.code) },
      });
    },
    { timeout: 60_000 },
  );
  return { ...summary, saved: true };
});
