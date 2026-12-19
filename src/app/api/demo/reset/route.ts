// Called once a night by Vercel Cron (vercel.json), which sends CRON_SECRET as a bearer token.
// It has no user, so the secret stands in for the role check.
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { isDemo } from "@/lib/demo";
import { resetDemo } from "@/lib/demo-reset";

export const maxDuration = 60;

function hasSecret(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) return false;
  const sent = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}

export async function GET(request: Request) {
  // Outside the demo this route does not exist.
  if (!isDemo()) return apiError(404, "not_found", "Not found");
  if (!hasSecret(request)) return apiError(401, "unauthenticated", "Please log in");
  if ((await resetDemo()) === "refused") {
    return apiError(409, "not_allowed", "This database was not set up as a demo");
  }
  return NextResponse.json({ reset: true });
}
