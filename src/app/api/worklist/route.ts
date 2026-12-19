import { HttpError, route } from "@/lib/api";
import { worklist } from "@/lib/results";
import { BENCH } from "@/lib/roles";
import { DEPARTMENTS } from "@/lib/schemas";

export const GET = route(BENCH, async ({ request }) => {
  const asked = new URL(request.url).searchParams.get("department");
  const department = DEPARTMENTS.find((d) => d === asked);
  if (!department) throw new HttpError(400, "invalid_input", `department must be one of ${DEPARTMENTS.join(", ")}`);
  return { orders: await worklist(department) };
});
