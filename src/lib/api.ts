import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { apiError } from "./api-error";
import { isDemo } from "./demo";
import { hasRole, type RoleName } from "./roles";
import { getCurrentUser, type CurrentUser } from "./session";

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

type Context = { params: Promise<Record<string, string>> };
type Handler = (input: {
  request: Request;
  user: CurrentUser;
  params: Record<string, string>;
}) => Promise<unknown>;

/** A change sent by another website's page carries that site's Origin. */
function fromAnotherSite(request: Request): boolean {
  if (request.method === "GET") return false;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("host") ?? new URL(request.url).host;
  return !URL.canParse(origin) || new URL(origin).host !== host;
}

/**
 * Every API route is built with this: it checks the login and role on the server
 * before the handler runs, and turns errors into the standard error shape.
 */
export function route(allowed: readonly RoleName[], handler: Handler, status = 200) {
  return async (request: Request, context: Context) => {
    try {
      if (fromAnotherSite(request)) return apiError(403, "forbidden", "Cross-site request refused");
      const user = await getCurrentUser();
      if (!user) return apiError(401, "unauthenticated", "Please log in");
      if (!hasRole(user.role, allowed)) return apiError(403, "forbidden", "Your role cannot do this");
      const params = await context.params;
      const body = await handler({ request, user, params });
      // A handler may answer with its own response, for a file download.
      return body instanceof Response ? body : NextResponse.json(body, { status });
    } catch (error) {
      if (error instanceof HttpError) return apiError(error.status, error.code, error.message);
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") return apiError(409, "conflict", "That value is already in use");
        if (error.code === "P2025") return apiError(404, "not_found", "Not found");
      }
      console.error(error);
      return apiError(500, "server_error", "Something went wrong");
    }
  };
}

/**
 * Anyone can be admin on the demo, so changes that would lock out other visitors or put
 * their pictures on a public site are refused.
 */
export function refuseInDemo(): void {
  if (isDemo()) throw new HttpError(403, "demo", "This is switched off in the demo");
}

/** Reads and validates a JSON body. */
export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new HttpError(400, "invalid_json", "The request body is not valid JSON");
  }
  const result = schema.safeParse(body);
  if (!result.success) {
    const message = result.error.issues.map((i) => i.message).join(" ");
    throw new HttpError(400, "invalid_input", message);
  }
  return result.data;
}
