import { readBody, route } from "@/lib/api";
import { listTests, testInclude, toTestDto } from "@/lib/catalogue";
import { db } from "@/lib/db";
import { ADMIN_ONLY, ANY_ROLE } from "@/lib/roles";
import { testCreateSchema } from "@/lib/schemas";

export const GET = route(ANY_ROLE, async () => ({ tests: await listTests() }));

export const POST = route(
  ADMIN_ONLY,
  async ({ request }) => {
    const { ranges, ...data } = await readBody(request, testCreateSchema);
    const test = await db.test.create({ data: { ...data, ranges: { create: ranges } }, include: testInclude });
    return { test: toTestDto(test) };
  },
  201,
);
