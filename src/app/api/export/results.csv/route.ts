import { route } from "@/lib/api";
import { auditNow } from "@/lib/audit";
import { ANALYSTS } from "@/lib/roles";
import { resultsCsv } from "@/lib/stats";
import { dayRange } from "@/lib/summaries";

export const GET = route(ANALYSTS, async ({ request, user }) => {
  const query = new URL(request.url).searchParams;
  const range = dayRange(query.get("from"), query.get("to"));
  const csv = await resultsCsv(range);
  const { from, to } = range;
  await auditNow({ actorUserId: user.id, action: "results.export", entity: "Result", entityId: "csv", meta: { from, to } });
  // The mark at the start makes Excel read it as UTF-8, for µ and ₹.
  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="results-${from}-to-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
