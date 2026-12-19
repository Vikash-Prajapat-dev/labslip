import { readBody, route } from "@/lib/api";
import { auditNow } from "@/lib/audit";
import { db } from "@/lib/db";
import { assertTestsExist } from "@/lib/panels";
import { ADMIN_ONLY } from "@/lib/roles";
import { panelSchema } from "@/lib/schemas";

export const PATCH = route(ADMIN_ONLY, async ({ request, params, user }) => {
  const { name, testIds } = await readBody(request, panelSchema);
  await assertTestsExist(testIds);
  await db.panel.update({
    where: { id: params.id },
    data: { name, tests: { deleteMany: {}, create: testIds.map((testId) => ({ testId })) } },
  });
  await auditNow({ actorUserId: user.id, action: "panel.update", entity: "Panel", entityId: params.id });
  return { id: params.id };
});
