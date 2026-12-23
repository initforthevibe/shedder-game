import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: { id: "11111111-1111-4111-8111-111111111111" } as { id: string } | null,
  allowed: true,
  block: "ok" as "ok" | "limit" | "error",
}));
const { blockPlayer, unblockPlayer, listBlocks } = vi.hoisted(() => ({
  blockPlayer: vi.fn(async () => state.block),
  unblockPlayer: vi.fn(async () => true),
  listBlocks: vi.fn(async () => [{ id: "b", name: "Kit", avatar: "punk", since: "2026-11-19T00:00:00Z" }]),
}));

vi.mock("@/lib/game/api", () => ({
  requireUser: async () => state.user,
  rateLimit: async () => state.allowed,
  jsonError: (status: number, error: string) => Response.json({ error }, { status }),
  createServiceClient: () => ({}),
}));
vi.mock("@/lib/moderation/load", () => ({ blockPlayer, unblockPlayer, listBlocks }));

import { GET, POST } from "../route";
import { DELETE } from "../[id]/route";

const TARGET = "22222222-2222-4222-8222-222222222222";
const req = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request("https://www.shithead.eu/api/blocks", {
    method,
    headers: { "content-type": "application/json", host: "www.shithead.eu", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

beforeEach(() => {
  state.user = { id: "11111111-1111-4111-8111-111111111111" };
  state.allowed = true;
  state.block = "ok";
  vi.clearAllMocks();
});

describe("POST /api/blocks", () => {
  it("401 signed out, nothing written", async () => {
    state.user = null;
    expect((await POST(req("POST", { profileId: TARGET }))).status).toBe(401);
    expect(blockPlayer).not.toHaveBeenCalled();
  });
  it("403 for a cross-site post", async () => {
    const res = await POST(req("POST", { profileId: TARGET }, { origin: "https://evil.example" }));
    expect(res.status).toBe(403);
    expect(blockPlayer).not.toHaveBeenCalled();
  });
  it("400 for a bad body or id", async () => {
    expect((await POST(req("POST", { profileId: "nope" }))).status).toBe(400);
    expect((await POST(req("POST", {}))).status).toBe(400);
  });
  it("429 over the rate limit", async () => {
    state.allowed = false;
    expect((await POST(req("POST", { profileId: TARGET }))).status).toBe(429);
  });
  it("204 with an empty body, the same for any id", async () => {
    const res = await POST(req("POST", { profileId: TARGET }));
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(blockPlayer).toHaveBeenCalledWith({}, "11111111-1111-4111-8111-111111111111", TARGET);
  });
  it("409 only when the own list is full", async () => {
    state.block = "limit";
    expect((await POST(req("POST", { profileId: TARGET }))).status).toBe(409);
  });
});

describe("DELETE /api/blocks/[id]", () => {
  const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
  it("401 signed out, 403 cross-site, 400 bad id, 204 otherwise", async () => {
    state.user = null;
    expect((await DELETE(req("DELETE"), ctx(TARGET))).status).toBe(401);
    state.user = { id: "11111111-1111-4111-8111-111111111111" };
    expect((await DELETE(req("DELETE", undefined, { origin: "https://evil.example" }), ctx(TARGET))).status).toBe(403);
    expect((await DELETE(req("DELETE"), ctx("nope"))).status).toBe(400);
    expect((await DELETE(req("DELETE"), ctx(TARGET))).status).toBe(204);
    expect(unblockPlayer).toHaveBeenCalledTimes(1);
  });
});

describe("GET /api/blocks", () => {
  it("401 signed out", async () => {
    state.user = null;
    expect((await GET()).status).toBe(401);
  });
  it("returns only the caller's own list, never cached", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(await res.json()).toEqual({ blocked: [{ id: "b", name: "Kit", avatar: "punk", since: "2026-11-19T00:00:00Z" }] });
    expect(listBlocks).toHaveBeenCalledWith({}, "11111111-1111-4111-8111-111111111111");
  });
});
