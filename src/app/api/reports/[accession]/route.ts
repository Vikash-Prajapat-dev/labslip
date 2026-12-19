import { route } from "@/lib/api";
import { openReport } from "@/lib/report";
import { REPORT_READERS } from "@/lib/roles";

export const GET = route(REPORT_READERS, async ({ request, params, user }) => {
  const asked = Number(new URL(request.url).searchParams.get("v")) || undefined;
  return openReport(params.accession, user.id, asked);
});
