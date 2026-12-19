// Calls every API route as every role, and as a visitor who is not logged in.
import { readdirSync, readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROLES, type RoleName } from "@/lib/roles";

const session = vi.hoisted(() => ({ user: null as null | { id: string; name: string; role: string } }));
const dbCalls = vi.hoisted(() => [] as string[]);

vi.mock("@/lib/session", () => ({ getCurrentUser: async () => session.user }));
// Stands in for the database and records every use of it.
vi.mock("@/lib/db", () => ({
  db: new Proxy(
    {},
    {
      get: (_, model: string) =>
        model === "$transaction"
          ? async () => {
              dbCalls.push("$transaction");
              return {};
            }
          : new Proxy(
          {},
          {
            get: (_target, method: string) => async () => {
              dbCalls.push(`${model}.${method}`);
              return [];
            },
          },
        ),
    },
  ),
}));

type Handler = (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response>;
// Listed one by one: Vite cannot follow a variable path through nested folders.
const ROUTES: Record<string, () => Promise<unknown>> = {
  "tests": () => import("@/app/api/tests/route"),
  "tests/[id]": () => import("@/app/api/tests/[id]/route"),
  "tests/import": () => import("@/app/api/tests/import/route"),
  "panels": () => import("@/app/api/panels/route"),
  "panels/[id]": () => import("@/app/api/panels/[id]/route"),
  "users": () => import("@/app/api/users/route"),
  "users/[id]": () => import("@/app/api/users/[id]/route"),
  patients: () => import("@/app/api/patients/route"),
  orders: () => import("@/app/api/orders/route"),
  "samples/[barcode]/[action]": () => import("@/app/api/samples/[barcode]/[action]/route"),
  worklist: () => import("@/app/api/worklist/route"),
  results: () => import("@/app/api/results/route"),
  "results/[id]/verify": () => import("@/app/api/results/[id]/verify/route"),
  "reports/[accession]": () => import("@/app/api/reports/[accession]/route"),
  "reports/[accession]/deliver": () => import("@/app/api/reports/[accession]/deliver/route"),
  "reports/tat": () => import("@/app/api/reports/tat/route"),
  "export/results.csv": () => import("@/app/api/export/results.csv/route"),
  lab: () => import("@/app/api/lab/route"),
  "patients/[id]/export": () => import("@/app/api/patients/[id]/export/route"),
  "patients/[id]/anonymise": () => import("@/app/api/patients/[id]/anonymise/route"),
};
const load = (path: string) => ROUTES[path]() as Promise<Record<string, Handler>>;

const EVERYONE: RoleName[] = [...ROLES];
const ADMIN: RoleName[] = ["ADMIN"];

// SPEC.md section 7: catalogue is read by all, written by ADMIN. Users are ADMIN only.
const MATRIX: [path: string, method: string, allowed: RoleName[]][] = [
  ["tests", "GET", EVERYONE],
  ["tests", "POST", ADMIN],
  ["tests/[id]", "PATCH", ADMIN],
  ["tests/import", "POST", ADMIN],
  ["panels", "GET", EVERYONE],
  ["panels", "POST", ADMIN],
  ["panels/[id]", "PATCH", ADMIN],
  ["users", "GET", ADMIN],
  ["users", "POST", ADMIN],
  ["users/[id]", "PATCH", ADMIN],
  ["patients", "GET", ["DESK", "ADMIN"]],
  ["orders", "POST", ["DESK", "ADMIN"]],
  ["samples/[barcode]/[action]", "POST", ["COLLECTOR", "TECH"]],
  ["worklist", "GET", ["TECH"]],
  ["results", "POST", ["TECH", "VERIFIER"]],
  ["results/[id]/verify", "POST", ["VERIFIER"]],
  ["reports/[accession]", "GET", ["DESK", "VERIFIER"]],
  ["reports/[accession]/deliver", "POST", ["DESK", "VERIFIER"]],
  ["reports/tat", "GET", ["ADMIN", "VERIFIER"]],
  ["export/results.csv", "GET", ["ADMIN", "VERIFIER"]],
  ["lab", "PATCH", ADMIN],
  ["patients/[id]/export", "GET", ADMIN],
  ["patients/[id]/anonymise", "POST", ADMIN],
];
/** Public on purpose. */
// The demo reset is not public: it has a secret instead of a user (tests/unit/demo.test.ts).
const PUBLIC = ["auth/[...nextauth]", "health", "verify/[code]", "demo/reset"];

async function call(path: string, method: string, headers: Record<string, string> = {}) {
  const handler = (await load(path))[method];
  const request = new Request(`http://localhost:3004/api/${path}`, {
    method,
    headers,
    body: method === "GET" ? undefined : "{}",
  });
  return handler(request, {
    params: Promise.resolve({ id: "x", barcode: "x", action: "reject", accession: "x" }),
  });
}

beforeEach(() => {
  session.user = null;
  dbCalls.length = 0;
});

describe.each(MATRIX)("%s %s", (path, method, allowed) => {
  it("refuses a visitor who is not logged in", async () => {
    const response = await call(path, method);
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("unauthenticated");
    expect(dbCalls).toEqual([]);
  });

  it.each([...ROLES])("treats %s correctly", async (role) => {
    session.user = { id: "u1", name: "Test", role };
    const response = await call(path, method);
    if (allowed.includes(role)) {
      // 200 for reads, 400 for writes with an empty body: both are past the role check.
      expect([200, 400]).toContain(response.status);
    } else {
      expect(response.status).toBe(403);
      expect(dbCalls).toEqual([]);
    }
  });
});

it("refuses a change sent from another website, even by an admin", async () => {
  session.user = { id: "u1", name: "Test", role: "ADMIN" };
  const response = await call("tests", "POST", { origin: "http://evil.example", host: "localhost:3004" });
  expect(response.status).toBe(403);
});

it("has every API route in the table above", () => {
  const root = new URL("../../src/app/api/", import.meta.url);
  const found = readdirSync(root, { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => file.endsWith("route.ts"))
    .flatMap((file) => {
      const path = file.replace(/\/route\.ts$/, "");
      if (PUBLIC.includes(path)) return [];
      const source = readFileSync(new URL(file, root), "utf8");
      return [...source.matchAll(/export (?:const|async function|function) (GET|POST|PUT|PATCH|DELETE)\b/g)].map(
        (match) => `${path} ${match[1]}`,
      );
    });
  expect(found.sort()).toEqual(MATRIX.map(([path, method]) => `${path} ${method}`).sort());
});
