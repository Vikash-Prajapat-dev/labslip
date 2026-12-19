import { HttpError, readBody, route } from "@/lib/api";
import { SAMPLE_HANDLERS } from "@/lib/roles";
import { moveSample } from "@/lib/samples";
import { rejectSchema } from "@/lib/schemas";

const ACTIONS = ["collect", "receive", "reject", "recollect"] as const;

export const POST = route(SAMPLE_HANDLERS, async ({ request, params, user }) => {
  const action = ACTIONS.find((a) => a === params.action);
  if (!action) throw new HttpError(404, "not_found", "Unknown sample step");
  const reason = action === "reject" ? (await readBody(request, rejectSchema)).reason : undefined;
  return moveSample(params.barcode, action, user.id, reason);
});
