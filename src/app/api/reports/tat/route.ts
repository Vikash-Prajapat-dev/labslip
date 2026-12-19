import { route } from "@/lib/api";
import { ANALYSTS } from "@/lib/roles";
import { turnaround } from "@/lib/stats";
import { dayRange } from "@/lib/summaries";

export const GET = route(ANALYSTS, async ({ request }) => {
  const query = new URL(request.url).searchParams;
  const range = dayRange(query.get("from"), query.get("to"));
  return { from: range.from, to: range.to, tests: await turnaround(range) };
});
