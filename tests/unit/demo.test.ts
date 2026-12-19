// The demo reset deletes everything, so what matters here is every way it must refuse.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/demo/reset/route";

const state = vi.hoisted(() => ({ settings: {} as object, wiped: 0, seeded: 0, user: null as object | null }));

vi.mock("@/lib/db", () => ({
  db: {
    lab: { findUnique: async () => ({ id: "lab", settings: state.settings }) },
    $transaction: async () => {
      state.wiped++;
    },
  },
}));
vi.mock("../../prisma/seed-data/run", () => ({
  seed: async () => {
    state.seeded++;
  },
}));
vi.mock("@/lib/session", () => ({ getCurrentUser: async () => state.user }));

const SECRET = "s".repeat(32);
const call = (token?: string) =>
  GET(new Request("http://localhost/api/demo/reset", { headers: token ? { authorization: `Bearer ${token}` } : {} }));

beforeEach(() => {
  Object.assign(state, { settings: { demo: true }, wiped: 0, seeded: 0, user: null });
  vi.stubEnv("DEMO_MODE", "true");
  vi.stubEnv("CRON_SECRET", SECRET);
  vi.stubEnv("SEED_PASSWORD", "demo-password");
});
afterEach(() => vi.unstubAllEnvs());

describe("demo reset", () => {
  it("wipes and reseeds a demo database when the secret is right", async () => {
    expect((await call(SECRET)).status).toBe(200);
    expect([state.wiped, state.seeded]).toEqual([1, 1]);
  });

  it("does not exist outside demo mode", async () => {
    vi.stubEnv("DEMO_MODE", "false");
    expect((await call(SECRET)).status).toBe(404);
    expect(state.wiped).toBe(0);
  });

  it.each([
    ["no secret", undefined, SECRET],
    ["a wrong secret", "x".repeat(32), SECRET],
    ["no secret configured", "", ""],
    ["a short secret configured", "short", "short"],
  ])("refuses %s", async (_, sent, configured) => {
    vi.stubEnv("CRON_SECRET", configured);
    expect((await call(sent)).status).toBe(401);
    expect(state.wiped).toBe(0);
  });

  it("never wipes a database that was not set up as a demo", async () => {
    state.settings = {};
    expect((await call(SECRET)).status).toBe(409);
    expect(state.wiped).toBe(0);
  });

  it("refuses without a password for the demo users, which would lock everyone out", async () => {
    vi.stubEnv("SEED_PASSWORD", "");
    expect((await call(SECRET)).status).toBe(409);
    expect(state.wiped).toBe(0);
  });
});
