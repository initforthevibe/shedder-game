import { beforeEach, describe, expect, test, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: { id: "me" } as { id: string } | null,
  allowed: true,
  sameOrigin: true,
  pushSpent: vi.fn(),
  loadSpent: vi.fn(),
}));

vi.mock("@/lib/game/api", () => ({
  createServiceClient: () => ({}),
  jsonError: (status: number, message: string) => new Response(JSON.stringify({ error: message }), { status }),
  rateLimit: async () => state.allowed,
  requireUser: async () => state.user,
}));
vi.mock("@/lib/game/sameOrigin", () => ({ requestIsSameOrigin: () => state.sameOrigin }));
vi.mock("@/lib/journey/powerUpsData", () => ({ loadSpent: state.loadSpent, pushSpent: state.pushSpent }));

import { GET, POST } from "@/app/api/journey/power-ups/route";

const post = (body: unknown) => POST(new Request("http://x/api/journey/power-ups", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
const good = { spent: { blockers: 1, draws: 0, startJokers: 0 } };

beforeEach(() => {
  state.user = { id: "me" };
  state.allowed = true;
  state.sameOrigin = true;
  state.pushSpent.mockReset().mockResolvedValue({ blockers: 1, draws: 0, startJokers: 0 });
  state.loadSpent.mockReset().mockResolvedValue({ blockers: 0, draws: 1, startJokers: 0 });
});

describe("GET /api/journey/power-ups", () => {
  test("401 signed out, 429 rate limited", async () => {
    state.user = null;
    expect((await GET()).status).toBe(401);
    state.user = { id: "me" };
    state.allowed = false;
    expect((await GET()).status).toBe(429);
  });

  test("answers { spent } with no-store, zeros when the account has no row", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ spent: { blockers: 0, draws: 1, startJokers: 0 } });
  });

  test("500 when the database fails", async () => {
    state.loadSpent.mockResolvedValue(null);
    expect((await GET()).status).toBe(500);
  });
});

describe("POST /api/journey/power-ups", () => {
  test("403 cross-site, even signed out", async () => {
    state.sameOrigin = false;
    state.user = null;
    expect((await post(good)).status).toBe(403);
  });

  test("401 signed out, 429 rate limited", async () => {
    state.user = null;
    expect((await post(good)).status).toBe(401);
    state.user = { id: "me" };
    state.allowed = false;
    expect((await post(good)).status).toBe(429);
  });

  test("422 for any body that is not exactly { spent: PowerUpCounts }", async () => {
    for (const bad of ["not json", {}, { spent: { blockers: -1, draws: 0, startJokers: 0 } }, { ...good, extra: 1 }, { spent: { blockers: 1, draws: 0 } }, null]) {
      expect((await post(bad)).status).toBe(422);
    }
    expect(state.pushSpent).not.toHaveBeenCalled();
  });

  test("pushes the validated counts for the session user and answers the server's counts", async () => {
    const res = await post(good);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ spent: { blockers: 1, draws: 0, startJokers: 0 } });
    expect(state.pushSpent).toHaveBeenCalledWith(expect.anything(), "me", good.spent);
  });

  test("500 when the progress or database could not be loaded", async () => {
    state.pushSpent.mockResolvedValue(null);
    expect((await post(good)).status).toBe(500);
  });
});
