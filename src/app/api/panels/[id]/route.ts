import { readBody, route } from "@/lib/api";
import { db } from "@/lib/db";
import { assertTestsExist } from "@/lib/panels";
import { ADMIN_ONLY } from "@/lib/roles";
import { panelSchema } from "@/lib/schemas";

export const PATCH = route(ADMIN_ONLY, async ({ request, params }) => {
  const { name, testIds } = await readBody(request, panelSchema);
  await assertTestsExist(testIds);
  await db.panel.update({
    where: { id: params.id },
    data: { name, tests: { deleteMany: {}, create: testIds.map((testId) => ({ testId })) } },
  });
  return { id: params.id };
});
