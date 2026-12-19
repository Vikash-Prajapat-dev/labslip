import { route } from "@/lib/api";
import { verifyResult } from "@/lib/results";
import { VERIFIERS } from "@/lib/roles";

export const POST = route(VERIFIERS, async ({ params, user }) => verifyResult(params.id, user.id));
