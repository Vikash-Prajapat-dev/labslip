import { route } from "@/lib/api";
import { markDelivered } from "@/lib/report";
import { REPORT_READERS } from "@/lib/roles";

export const POST = route(REPORT_READERS, async ({ params, user }) => markDelivered(params.accession, user.id));
