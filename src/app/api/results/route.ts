import { readBody, route } from "@/lib/api";
import { enterResult } from "@/lib/results";
import { RESULT_ENTRY } from "@/lib/roles";
import { resultSchema } from "@/lib/schemas";

export const POST = route(
  RESULT_ENTRY,
  async ({ request, user }) => enterResult(await readBody(request, resultSchema), user.id),
  201,
);
