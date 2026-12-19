import { readBody, route } from "@/lib/api";
import { testInclude, toTestDto } from "@/lib/catalogue";
import { db } from "@/lib/db";
import { ADMIN_ONLY } from "@/lib/roles";
import { testUpdateSchema } from "@/lib/schemas";

export const PATCH = route(ADMIN_ONLY, async ({ request, params }) => {
  const { ranges, ...data } = await readBody(request, testUpdateSchema);
  // One nested write, so the old ranges go only if the new ones are saved.
  const test = await db.test.update({
    where: { id: params.id },
    data: { ...data, ...(ranges && { ranges: { deleteMany: {}, create: ranges } }) },
    include: testInclude,
  });
  return { test: toTestDto(test) };
});
