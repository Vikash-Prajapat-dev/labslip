import { readBody, route } from "@/lib/api";
import { anonymisePatient } from "@/lib/privacy";
import { ADMIN_ONLY } from "@/lib/roles";
import { confirmSchema } from "@/lib/schemas";

export const POST = route(ADMIN_ONLY, async ({ request, params, user }) => {
  await readBody(request, confirmSchema);
  return anonymisePatient(params.id, user.id);
});
