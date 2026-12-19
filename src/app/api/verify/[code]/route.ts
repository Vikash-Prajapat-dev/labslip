// Public: the address behind the QR code on a printed report. Shows no patient or result data.
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { allowCheck } from "@/lib/check-limit";
import { checkReport } from "@/lib/report";

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  const caller = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (!allowCheck(caller)) return apiError(429, "rate_limited", "Too many checks. Try again in a minute.");
  const found = await checkReport((await context.params).code);
  return found ? NextResponse.json(found) : apiError(404, "not_found", "No report has this code");
}
