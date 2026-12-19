import { readBody, route } from "@/lib/api";
import { auditNow } from "@/lib/audit";
import { listPanels } from "@/lib/catalogue";
import { db } from "@/lib/db";
import { assertTestsExist } from "@/lib/panels";
import { ADMIN_ONLY, ANY_ROLE } from "@/lib/roles";
import { panelSchema } from "@/lib/schemas";

export const GET = route(ANY_ROLE, async () => ({ panels: await listPanels() }));

export const POST = route(
  ADMIN_ONLY,
  async ({ request, user }) => {
    const { name, testIds } = await readBody(request, panelSchema);
    await assertTestsExist(testIds);
    const panel = await db.panel.create({
      data: { name, tests: { create: testIds.map((testId) => ({ testId })) } },
    });
    await auditNow({ actorUserId: user.id, action: "panel.create", entity: "Panel", entityId: panel.id });
    return { id: panel.id };
  },
  201,
);
