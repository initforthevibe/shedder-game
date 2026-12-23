import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: { id: "11111111-1111-4111-8111-111111111111" } as { id: string } | null,
  allowed: true,
  result: "ok" as "ok" | "error",
}));
const { createReport } = vi.hoisted(() => ({ createReport: vi.fn(async () => state.result) }));

vi.mock("@/lib/game/api", () => ({
  requireUser: async () => state.user,
  rateLimit: async () => state.allowed,
  jsonError: (status: number, error: string) => Response.json({ error }, { status }),
  createServiceClient: () => ({}),
}));
vi.mock("@/lib/moderation/load", () => ({ createReport }));

import { POST } from "../route";

const TARGET = "22222222-2222-4222-8222-222222222222";
const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://www.shithead.eu/api/reports", {
    method: "POST",
    headers: { "content-type": "application/json", host: "www.shithead.eu", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  state.user = { id: "11111111-1111-4111-8111-111111111111" };
  state.allowed = true;
  state.result = "ok";
  vi.clearAllMocks();
});

describe("POST /api/reports", () => {
  it("401 signed out", async () => {
    state.user = null;
    expect((await POST(req({ reportedId: TARGET, reason: "spam" }))).status).toBe(401);
    expect(createReport).not.toHaveBeenCalled();
  });
  it("403 cross-site", async () => {
    expect((await POST(req({ reportedId: TARGET, reason: "spam" }, { origin: "https://evil.example" }))).status).toBe(403);
    expect(createReport).not.toHaveBeenCalled();
  });
  it("400 for malformed input, before any limit or write", async () => {
    expect((await POST(req("not json"))).status).toBe(400);
    expect((await POST(req({ reportedId: TARGET, reason: "rude" }))).status).toBe(400);
    expect((await POST(req({ reportedId: "x", reason: "spam" }))).status).toBe(400);
    expect(createReport).not.toHaveBeenCalled();
  });
  it("429 over the hourly limit", async () => {
    state.allowed = false;
    expect((await POST(req({ reportedId: TARGET, reason: "spam" }))).status).toBe(429);
    expect(createReport).not.toHaveBeenCalled();
  });
  it("answers { ok: true } for any well-formed report", async () => {
    const res = await POST(req({ reportedId: TARGET, kind: "chat", reason: "hate", note: "n", messageText: "m" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(createReport).toHaveBeenCalledWith({}, "11111111-1111-4111-8111-111111111111", expect.objectContaining({ reportedId: TARGET, kind: "chat", reason: "hate" }));
  });
  it("500 with a fixed message when the write fails", async () => {
    state.result = "error";
    const res = await POST(req({ reportedId: TARGET, reason: "spam" }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "could not report" });
  });
});
