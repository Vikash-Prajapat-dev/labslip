import { NextResponse } from "next/server";

/** The error shape every API route returns (SPEC.md section 7). */
export function apiError(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}
