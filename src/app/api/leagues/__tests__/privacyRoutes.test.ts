import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { memoryDb } from "@/lib/leagues/__tests__/memoryDb";

const LEAGUE = "11110000-0000-4000-8000-000000000001";
const ROOM = "22220000-0000-4000-8000-000000000001";
const ADMIN = "a0000000-0000-4000-8000-00000000000a";
const MEMBER = "d0000000-0000-4000-8000-00000000000d";
const OUTSIDER = "b0000000-0000-4000-8000-00000000000b";

const env = vi.hoisted(() => ({
  user: null as { id: string } | null,
  allowed: true,
  db: null as unknown,
  broadcasts: [] as { topic: string; event: string; payload: unknown }[][],
  single: [] as { topic: string; event: string; payload: unknown }[],
  rpc: vi.fn<(...a: unknown[]) => Promise<{ data: unknown; error: unknown }>>(async () => ({ data: null, error: null })),
  railOk: true,
}));

vi.mock("@/lib/game/api", () => ({
  requireUser: async () => env.user,
  rateLimit: async () => env.allowed,
  jsonError: (status: number, error: string) => Response.json({ error }, { status }),
  createServiceClient: () => env.db,
  broadcastMany: async (m: { topic: string; event: string; payload: unknown }[]) => void env.broadcasts.push(m),
  broadcast: async (topic: string, event: string, payload: unknown) => void env.single.push({ topic, event, payload }),
}));
vi.mock("@/lib/moderation/load", () => ({ blockEdges: async () => ({ iBlocked: false, blockedMe: false }) }));
vi.mock("@/lib/invites/recordInviter", () => ({ recordInviter: async () => {} }));
vi.mock("@/lib/rail/data", () => ({
  railAccess: async () => env.railOk,
  isSeated: async () => false,
  railNotFound: () => Response.json({ error: "not found" }, { status: 404 }),
}));

import { GET as getLeague, PATCH as patchLeague } from "../[id]/route";
import { GET as getLeaderboard } from "../[id]/leaderboard/route";
import { POST as joinById } from "../[id]/join/route";
import { POST as requestJoin } from "../[id]/requests/route";
import { POST as acceptRoute } from "../[id]/requests/[requestId]/accept/route";
import { PATCH as patchMe } from "../[id]/me/route";
import { POST as railChat } from "@/app/api/rooms/[id]/rail/chat/route";

const ctx = (id = LEAGUE) => ({ params: Promise.resolve({ id }) });
const req = (method: string, body?: unknown, url = `https://www.shithead.eu/api/leagues/${LEAGUE}`) =>
  new Request(url, {
    method,
    headers: { "content-type": "application/json", host: "www.shithead.eu" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }) as never;

const lbReq = () => new NextRequest(`https://www.shithead.eu/api/leagues/${LEAGUE}/leaderboard`);

function world(level: string, railAt: string | null = null, profile: Record<string, unknown> = {}) {
  const profiles = [ADMIN, MEMBER, OUTSIDER].map((id) => ({
    id, display_name: "P", avatar: "punk", avatar_upload_status: null, avatar_upload_token: null,
    onboarded_at: "2026-10-01T00:00:00Z", created_at: "2026-10-01T00:00:00Z", ...profile,
  }));
  const m = memoryDb(
    {
      leagues: [{ id: LEAGUE, name: "Night", visibility: level, ruleset: { deckCount: 1, cards: {}, timers: { turnMs: 1000 } }, admin_id: ADMIN, invite_code: "abcabcabcabc", rail_public_at: railAt }],
      league_members: [
        { league_id: LEAGUE, profile_id: ADMIN, role: "admin", joined_at: "1", show_on_profile: true },
        { league_id: LEAGUE, profile_id: MEMBER, role: "member", joined_at: "2", show_on_profile: true },
      ],
      profiles,
      rooms: [{ id: ROOM, league_id: LEAGUE }],
      game_results: [],
      league_join_requests: [],
    },
    { league_members: (r) => ({ ...r, profile: profiles.find((p) => p.id === r.profile_id) }) },
  );
  env.db = Object.assign(m.db as object, { rpc: env.rpc });
  return m;
}

beforeEach(() => {
  env.user = { id: OUTSIDER };
  env.allowed = true;
  env.broadcasts = [];
  env.single = [];
  env.railOk = true;
  env.rpc.mockReset();
  env.rpc.mockResolvedValue({ data: null, error: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /api/leagues/[id]", () => {
  it("401 signed out, 404 unknown, 200 for an outsider of every level (never 403)", async () => {
    world("invite_only");
    env.user = null;
    expect((await getLeague(req("GET"), ctx())).status).toBe(401);
    env.user = { id: OUTSIDER };
    expect((await getLeague(req("GET"), ctx("99990000-0000-4000-8000-000000000009"))).status).toBe(404);
    for (const level of ["invite_only", "request", "public"]) {
      world(level);
      const res = await getLeague(req("GET"), ctx());
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.viewer).toBe("outsider");
      expect(body.league.inviteCode).toBeNull();
    }
  });
});

describe("GET /api/leagues/[id]/leaderboard", () => {
  it("outsiders get standings only of a Public league; every other no is the uniform 404", async () => {
    for (const [level, status] of [["invite_only", 404], ["request", 404], ["public", 200]] as const) {
      world(level);
      const res = await getLeaderboard(lbReq(), ctx());
      expect(res.status).toBe(status);
    }
    world("invite_only");
    expect((await getLeaderboard(lbReq(), ctx("99990000-0000-4000-8000-000000000009"))).status).toBe(404);
    env.user = { id: MEMBER };
    expect((await getLeaderboard(lbReq(), ctx())).status).toBe(200);
  });
});

describe("POST /api/leagues/[id]/join", () => {
  it("joins a Public league; By request and Invite only answer exactly like an unknown league (404)", async () => {
    const pub = world("public");
    expect((await joinById(req("POST"), ctx())).status).toBe(200);
    expect(pub.state.writes.some((w) => w.table === "league_members")).toBe(true);
    for (const level of ["request", "invite_only"]) {
      const w = world(level);
      const res = await joinById(req("POST"), ctx());
      const unknown = await joinById(req("POST"), ctx("99990000-0000-4000-8000-000000000009"));
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual(await unknown.json());
      expect(w.state.writes).toHaveLength(0);
    }
  });
});

describe("POST /api/leagues/[id]/requests", () => {
  it("requests a By request league (200 requested), 404 for Invite only, 409 use_join for Public, 429 over the limit", async () => {
    const w = world("request");
    const ok = await requestJoin(req("POST"), ctx());
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ status: "requested" });
    expect(w.state.writes).toHaveLength(1);
    world("invite_only");
    expect((await requestJoin(req("POST"), ctx())).status).toBe(404);
    world("public");
    const pub = await requestJoin(req("POST"), ctx());
    expect(pub.status).toBe(409);
    expect((await pub.json()).code).toBe("use_join");
    world("request");
    env.allowed = false;
    expect((await requestJoin(req("POST"), ctx())).status).toBe(429);
  });

  it("refuses a cross-site post and a signed-out caller", async () => {
    world("request");
    const cross = new Request("https://www.shithead.eu/x", { method: "POST", headers: { origin: "https://evil.example", host: "www.shithead.eu" } });
    expect((await requestJoin(cross as never, ctx())).status).toBe(403);
    env.user = null;
    expect((await requestJoin(req("POST"), ctx())).status).toBe(401);
  });
});

describe("accept route", () => {
  it("only the league admin; everyone else gets 404 and nothing is written", async () => {
    const w = world("request");
    w.state.tables.league_join_requests.push({ id: "33330000-0000-4000-8000-000000000003", league_id: LEAGUE, requester_id: OUTSIDER, status: "pending", shadow: false, created_at: new Date().toISOString(), decided_at: null });
    const rctx = { params: Promise.resolve({ id: LEAGUE, requestId: "33330000-0000-4000-8000-000000000003" }) };
    env.user = { id: MEMBER };
    expect((await acceptRoute(req("POST"), rctx)).status).toBe(404);
    expect(w.state.writes).toHaveLength(0);
    env.user = { id: ADMIN };
    expect((await acceptRoute(req("POST"), rctx)).status).toBe(200);
    expect(w.state.writes.some((x) => x.table === "league_members")).toBe(true);
  });
});

describe("PATCH /api/leagues/[id]/me", () => {
  it("sets the own switch; 404 for a non-member; 422 for a bad body", async () => {
    const w = world("invite_only");
    env.user = { id: MEMBER };
    expect((await patchMe(req("PATCH", { showOnProfile: false }), ctx())).status).toBe(200);
    expect(w.state.tables.league_members.find((m) => m.profile_id === MEMBER)?.show_on_profile).toBe(false);
    expect((await patchMe(req("PATCH", { showOnProfile: "no" }), ctx())).status).toBe(422);
    env.user = { id: OUTSIDER };
    expect((await patchMe(req("PATCH", { showOnProfile: true }), ctx())).status).toBe(404);
  });
});

describe("PATCH /api/leagues/[id]", () => {
  it("404 for a non-admin (same body as unknown), 422 for a bad level, 409 confirm_required with nothing changed", async () => {
    world("invite_only");
    env.user = { id: MEMBER };
    const notAdmin = await patchLeague(req("PATCH", { visibility: "public" }), ctx());
    const unknown = await patchLeague(req("PATCH", { visibility: "public" }), ctx("99990000-0000-4000-8000-000000000009"));
    expect(notAdmin.status).toBe(404);
    expect(await notAdmin.json()).toEqual(await unknown.json());
    env.user = { id: ADMIN };
    expect((await patchLeague(req("PATCH", { visibility: "private" }), ctx())).status).toBe(422);
    const ask = await patchLeague(req("PATCH", { visibility: "public" }), ctx());
    expect(ask.status).toBe(409);
    expect(await ask.json()).toMatchObject({ code: "confirm_required", confirm: "public" });
    expect(env.rpc).not.toHaveBeenCalled();
  });

  it("a confirmed change goes through set_league_level; leaving Public returns the new code and tells open rail clients", async () => {
    world("public", "2026-11-20T10:00:00Z");
    env.user = { id: ADMIN };
    const needs = await patchLeague(req("PATCH", { visibility: "request" }), ctx());
    expect(needs.status).toBe(409);
    expect((await needs.json()).confirm).toBe("downgrade");
    env.rpc.mockResolvedValue({
      data: [{ new_invite_code: "ffffffffffff", new_rail_public_at: null, ended_rooms: [ROOM] }],
      error: null,
    });
    const res = await patchLeague(req("PATCH", { visibility: "request", confirm: "downgrade" }), ctx());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ visibility: "request", railPublic: false, inviteCode: "ffffffffffff" });
    expect(env.rpc).toHaveBeenCalledWith("set_league_level", { p_league: LEAGUE, p_visibility: "request", p_rail_public: null });
    expect(env.broadcasts[0]).toEqual([
      { topic: `room:${ROOM}:rail`, event: "ended", payload: { ended: true, scope: "outsiders" }, private: true },
    ]);
  });

  it("going Public with a confirmation sends no `ended` and no code", async () => {
    world("request");
    env.user = { id: ADMIN };
    env.rpc.mockResolvedValue({ data: [{ new_invite_code: "abcabcabcabc", new_rail_public_at: "2026-11-20T11:00:00Z", ended_rooms: [] }], error: null });
    const res = await patchLeague(req("PATCH", { visibility: "public", confirm: "public" }), ctx());
    expect(await res.json()).toEqual({ visibility: "public", railPublic: true, inviteCode: null });
    expect(env.broadcasts).toHaveLength(0);
  });
});

describe("POST /api/rooms/[id]/rail/chat (guest flag and gate)", () => {
  const chat = () => railChat(req("POST", { id: "m1", kind: "text", text: "go go" }, `https://www.shithead.eu/api/rooms/${ROOM}/rail/chat`), { params: Promise.resolve({ id: ROOM }) });

  it("a member's message has no guest flag", async () => {
    world("public", "2026-11-20T10:00:00Z");
    env.user = { id: MEMBER };
    expect((await chat()).status).toBe(200);
    expect("guest" in (env.single[0].payload as object)).toBe(false);
    expect(env.single[0].payload).toMatchObject({ senderId: MEMBER, side: "rail" });
  });

  it("an outsider with an old onboarded account sends with guest: true, set by the server", async () => {
    world("public", "2026-11-20T10:00:00Z");
    expect((await chat()).status).toBe(200);
    expect(env.single[0].payload).toMatchObject({ senderId: OUTSIDER, guest: true });
  });

  it("a young or not onboarded outsider gets the uniform 403 with a fixed body and nothing is sent", async () => {
    for (const profile of [{ onboarded_at: null }, { created_at: new Date().toISOString() }]) {
      world("public", "2026-11-20T10:00:00Z", profile);
      const res = await chat();
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: "not available yet", code: "chat_gate" });
    }
    expect(env.single).toHaveLength(0);
  });

  it("no rail access stays the uniform 404", async () => {
    world("request");
    env.railOk = false;
    expect((await chat()).status).toBe(404);
  });
});
