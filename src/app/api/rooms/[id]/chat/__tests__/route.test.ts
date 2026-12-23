import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: { id: "11111111-1111-4111-8111-111111111111" } as { id: string } | null,
  allowed: true,
  member: true,
}));
const broadcast = vi.hoisted(() => vi.fn(async () => {}));

vi.mock("@/lib/game/api", () => ({
  requireUser: async () => state.user,
  rateLimit: async () => state.allowed,
  broadcast,
  jsonError: (status: number, error: string) => Response.json({ error }, { status }),
  createServiceClient: () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.eq = () => q;
      q.maybeSingle = async () => ({ data: state.member ? { profile_id: "x" } : null });
      q.single = async () => ({
        data: table === "profiles" ? { display_name: "Kit", avatar: "punk" } : null,
      });
      return q;
    },
  }),
}));

import { POST } from "../route";

const post = (body: unknown) =>
  POST(
    new Request("https://www.shithead.eu/api/rooms/r1/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "r1" }) },
  );

beforeEach(() => {
  state.user = { id: "11111111-1111-4111-8111-111111111111" };
  state.allowed = true;
  state.member = true;
  vi.clearAllMocks();
});

describe("POST /api/rooms/[id]/chat validation", () => {
  it("refuses a signed-out caller and a rate-limited one", async () => {
    state.user = null;
    expect((await post({ id: "m1", kind: "text", text: "hi" })).status).toBe(401);
    state.user = { id: "11111111-1111-4111-8111-111111111111" };
    state.allowed = false;
    expect((await post({ id: "m1", kind: "text", text: "hi" })).status).toBe(429);
    expect(broadcast).not.toHaveBeenCalled();
  });

  it("rejects malformed bodies", async () => {
    expect((await post("{not json")).status).toBe(400);
    expect((await post({ kind: "text", text: "hi" })).status).toBe(422);
    expect((await post({ id: "m1", kind: "gif", text: "hi" })).status).toBe(422);
    expect((await post({ id: "m1", kind: "text", text: "   " })).status).toBe(422);
    expect((await post({ id: "m1", kind: "text" })).status).toBe(422);
    expect(broadcast).not.toHaveBeenCalled();
  });

  it("rejects an unknown emote or a bad variant", async () => {
    expect((await post({ id: "m1", kind: "emote", emote: "nope", variant: 0 })).status).toBe(422);
    expect((await post({ id: "m1", kind: "emote", emote: "laughing", variant: -1 })).status).toBe(422);
    expect((await post({ id: "m1", kind: "emote", emote: "laughing", variant: 0.5 })).status).toBe(422);
    expect((await post({ id: "m1", kind: "emote", emote: "laughing", variant: "0" })).status).toBe(422);
    expect(broadcast).not.toHaveBeenCalled();
  });

  it("refuses someone who is not in the room", async () => {
    state.member = false;
    expect((await post({ id: "m1", kind: "text", text: "hi" })).status).toBe(403);
    expect(broadcast).not.toHaveBeenCalled();
  });

  it("broadcasts a valid text and a valid emote with the server-side sender", async () => {
    expect((await post({ id: "m1", kind: "text", text: "hi" })).status).toBe(200);
    expect((await post({ id: "m2", kind: "emote", emote: "laughing", variant: 0 })).status).toBe(200);
    expect(broadcast).toHaveBeenCalledTimes(2);
    const calls = broadcast.mock.calls as unknown as [string, string, Record<string, unknown>][];
    expect(calls[0][0]).toBe("room:r1:chat");
    expect(calls[0][2]).toMatchObject({
      senderId: "11111111-1111-4111-8111-111111111111",
      name: "Kit",
      kind: "text",
      text: "hi",
    });
    expect(calls[1][2]).toMatchObject({ kind: "emote", emote: "laughing", variant: 0 });
  });
});
