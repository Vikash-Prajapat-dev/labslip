import { readBody, refuseInDemo, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { ADMIN_ONLY } from "@/lib/roles";
import { labSchema } from "@/lib/schemas";

/** The report header. There is one lab. */
export const PATCH = route(ADMIN_ONLY, async ({ request, user }) => {
  refuseInDemo();
  const data = await readBody(request, labSchema);
  await db.$transaction(async (tx) => {
    await tx.lab.upsert({ where: { id: "lab" }, create: { id: "lab", ...data }, update: data });
    await audit(tx, { actorUserId: user.id, action: "lab.update", entity: "Lab", entityId: "lab" });
  });
  return { saved: true };
});
