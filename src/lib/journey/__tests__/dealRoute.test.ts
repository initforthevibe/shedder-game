import { beforeEach, expect, test, vi } from "vitest";
import { GET, POST } from "@/app/api/journey/deal/route";
import { journeyTable } from "../table";
import { createGame } from "@/engine";

const mock = vi.hoisted(() => ({
  user: vi.fn(), limit: vi.fn(),
  query: {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(), update: vi.fn().mockReturnThis(), maybeSingle: vi.fn(),
  },
}));
vi.mock("@/lib/game/api", () => ({
  requireUserId: mock.user, rateLimit: mock.limit,
  createServiceClient: () => ({ from: () => mock.query }),
  jsonError: (status: number) => new Response(null, { status }),
}));

const revision = crypto.randomUUID();
const base = crypto.randomUUID();
const change = { base, revision, snapshot: null };
function request(body?: unknown, account = "me", origin = "https://game.test") {
  return new Request("https://game.test/api/journey/deal", {
    method: body ? "POST" : "GET", headers: { "x-journey-account": account, origin, host: "game.test" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mock.user.mockResolvedValue({ id: "me" });
  mock.limit.mockResolvedValue(true);
  mock.query.maybeSingle.mockResolvedValue({ data: null, error: null });
});

test("refuses cross-site writes, switched accounts, expired sessions and excess traffic", async () => {
  expect((await POST(request(change, "me", "https://elsewhere.test"))).status).toBe(403);
  expect((await POST(request(change, "other"))).status).toBe(403);
  expect((await GET(request(undefined, "other"))).status).toBe(403);
  mock.user.mockResolvedValueOnce(null);
  expect((await GET(request())).status).toBe(401);
  mock.limit.mockResolvedValue(false);
  expect((await POST(request(change))).status).toBe(429);
  expect(mock.query.maybeSingle).not.toHaveBeenCalled();
});

test("reads only the signed-in profile and never caches hidden cards", async () => {
  const res = await GET(request());
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect(await res.json()).toEqual({ revision: null, snapshot: null });
  expect(mock.query.eq).toHaveBeenCalledWith("profile_id", "me");
});

test("accepts a real deal, ignores supplied profile IDs and detects competing first inserts", async () => {
  const table = journeyTable(1, 1)!;
  const state = createGame({ config: table.config, playerIds: table.seats.map(s => s.profile_id), seed: "transfer" });
  const snapshot = JSON.stringify({ v: 1, table, before: {}, deal: { state, savedAt: 100, visits: [], plan: null } });
  const body = { revision, base: null, snapshot, profile_id: "other" };
  mock.query.maybeSingle.mockResolvedValueOnce({ data: { revision } });
  expect((await POST(request(body))).status).toBe(200);
  expect(mock.query.insert).toHaveBeenCalledWith({ profile_id: "me", revision, snapshot });
  mock.query.maybeSingle.mockResolvedValueOnce({ error: { code: "23505" } });
  expect((await POST(request(body))).status).toBe(409);
});

test("clears conditionally and reports a stale revision without retrying unconditionally", async () => {
  expect((await POST(request(change))).status).toBe(409);
  expect(mock.query.update).toHaveBeenCalledWith({ revision, snapshot: null });
  expect(mock.query.eq).toHaveBeenCalledWith("profile_id", "me");
  expect(mock.query.eq).toHaveBeenCalledWith("revision", base);
  expect(mock.query.insert).not.toHaveBeenCalled();
});

test("rejects malformed hands and revision tokens before reaching storage", async () => {
  for (const body of [{ ...change, snapshot: "{}" }, { ...change, base: revision }, { ...change, revision: "bad" }]) {
    expect((await POST(request(body))).status).toBe(400);
  }
  expect(mock.query.maybeSingle).not.toHaveBeenCalled();
});
