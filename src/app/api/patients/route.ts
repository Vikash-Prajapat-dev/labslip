import { HttpError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { FRONT_DESK } from "@/lib/roles";
import { normalisePhone } from "@/lib/schemas";

// Search by phone only, so the whole patient list cannot be paged through.
export const GET = route(FRONT_DESK, async ({ request }) => {
  const phone = normalisePhone(new URL(request.url).searchParams.get("phone") ?? "");
  if (phone.length !== 10) throw new HttpError(400, "invalid_input", "Phone number must have 10 digits");
  const patients = await db.patient.findMany({
    where: { phone, anonymised: false },
    select: { id: true, name: true, sex: true, ageYears: true, ageMonths: true, ageRecordedAt: true },
    orderBy: { name: "asc" },
    take: 20,
  });
  return { patients };
});
