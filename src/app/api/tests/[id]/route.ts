import { readBody, route } from "@/lib/api";
import { auditNow } from "@/lib/audit";
import { testInclude, toTestDto } from "@/lib/catalogue";
import { db } from "@/lib/db";
import { ADMIN_ONLY } from "@/lib/roles";
import { testUpdateSchema } from "@/lib/schemas";

export const PATCH = route(ADMIN_ONLY, async ({ request, params, user }) => {
  const { ranges, ...data } = await readBody(request, testUpdateSchema);
  // One nested write, so the old ranges go only if the new ones are saved.
  const test = await db.test.update({
    where: { id: params.id },
    data: { ...data, ...(ranges && { ranges: { deleteMany: {}, create: ranges } }) },
    include: testInclude,
  });
  // The new values, so a later reader can see which limits were in force when.
  await auditNow({
    actorUserId: user.id,
    action: "test.update",
    entity: "Test",
    entityId: test.id,
    meta: { ...data, ...(ranges && { ranges }) },
  });
  return { test: toTestDto(test) };
});
