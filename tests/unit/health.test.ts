import { beforeEach, describe, expect, it, vi } from "vitest";

const queryRaw = vi.fn();
vi.mock("@/lib/db", () => ({ db: { $queryRaw: queryRaw } }));

const { GET } = await import("@/app/api/health/route");

describe("GET /api/health", () => {
  // Braces matter: a function returned from beforeEach is run again as cleanup.
  beforeEach(() => {
    queryRaw.mockReset();
  });

  it("is ok when the database answers", async () => {
    queryRaw.mockResolvedValue([{ "?column?": 1 }]);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok", database: "ok" });
  });

  it("returns 503 without leaking the database error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    queryRaw.mockRejectedValue(new Error("password authentication failed"));
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("password");
  });
});
