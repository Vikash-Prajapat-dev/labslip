import { route } from "@/lib/api";
import { exportPatient } from "@/lib/privacy";
import { ADMIN_ONLY } from "@/lib/roles";

export const GET = route(ADMIN_ONLY, async ({ params, user }) => {
  const data = await exportPatient(params.id, user.id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="patient-data.json"`,
      "Cache-Control": "no-store",
    },
  });
});
