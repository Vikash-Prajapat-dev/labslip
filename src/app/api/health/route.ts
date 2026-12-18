import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Public on purpose (Docker health check): returns no data and no error details.
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", database: "ok" });
  } catch (error) {
    console.error("Health check failed", error);
    return apiError(503, "database_unavailable", "Database is not reachable");
  }
}
