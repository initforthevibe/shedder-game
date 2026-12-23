import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryDb } from "./memoryDb";

const blocks = vi.hoisted(() => ({ value: { iBlocked: false, blockedMe: false } as { iBlocked: boolean; blockedMe: boolean } | null }));
vi.mock("@/lib/moderation/load", () => ({ blockEdges: async () => blocks.value }));
const recorded = vi.hoisted(() => ({ calls: [] as string[][] }));
vi.mock("@/lib/invites/recordInviter", () => ({
  recordInviter: async (_db: unknown, invitee: string, host: string) => void recorded.calls.push([invitee, host]),
}));

import { getLeagueDetail } from "@/lib/game/leagues";
import { decideRequest, listPendingRequests, setShowOnProfile, submitJoinRequest } from "../requestsLoad";

const LEAGUE = "11110000-0000-4000-8000-000000000001";
const ADMIN = "a0000000-0000-4000-8000-00000000000a";
const MEMBER = "d0000000-0000-4000-8000-00000000000d";
const HIDDEN = "c0000000-0000-4000-8000-00000000000c";
const OUTSIDER = "b0000000-0000-4000-8000-00000000000b";
const NOW = new Date("2026-11-20T12:00:00Z");

const RULESET = { deckCount: 1, cards: {}, timers: { turnMs: 30000 }, prison: {} };

function world(level: string, railAt: string | null = null, extra: Record<string, Record<string, unknown>[]> = {}) {
  const profiles = [ADMIN, MEMBER, HIDDEN, OUTSIDER].map((id) => ({
    id, display_name: `P-${id.slice(0, 2)}`, avatar: "punk", avatar_upload_status: null, avatar_upload_token: null, created_at: "2026-01-01T00:00:00Z",
  }));
  const members = [
    { league_id: LEAGUE, profile_id: ADMIN, role: "admin", joined_at: "1", show_on_profile: true },
    { league_id: LEAGUE, profile_id: MEMBER, role: "member", joined_at: "2", show_on_profile: true },
    { league_id: LEAGUE, profile_id: HIDDEN, role: "member", joined_at: "3", show_on_profile: false },
  ];
  return memoryDb(
    {
      leagues: [{ id: LEAGUE, name: "Night", visibility: level, ruleset: RULESET, admin_id: ADMIN, invite_code: "abcabcabcabc", rail_public_at: railAt }],
      league_members: members,
      profiles,
      league_join_requests: [],
      game_results: [],
      ...extra,
    },
    { league_members: (r) => ({ ...r, profile: profiles.find((p) => p.id === r.profile_id) }) },
  );
}

beforeEach(() => {
  blocks.value = { iBlocked: false, blockedMe: false };
  recorded.calls = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getLeagueDetail is viewer-shaped and never 403", () => {
  it("an unknown or malformed id is 404", async () => {
    const { db } = world("public");
    expect(await getLeagueDetail(db, "99990000-0000-4000-8000-000000000009", OUTSIDER)).toEqual({ status: 404 });
    expect(await getLeagueDetail(db, "not-a-uuid", OUTSIDER)).toEqual({ status: 404 });
  });

  it("outsider of an Invite only league: name, shown members and the total only", async () => {
    const { db } = world("invite_only");
    const r = await getLeagueDetail(db, LEAGUE, OUTSIDER);
    expect(r.status).toBe(200);
    if (r.status !== 200) return;
    const d = r.data;
    expect(d.viewer).toBe("outsider");
    expect(d.league).toMatchObject({ name: "Night", ruleset: null, rulesetSummary: null, inviteCode: null, adminId: null, railPublic: false });
    expect(d.members.map((m) => m.profileId).sort()).toEqual([ADMIN, MEMBER].sort());
    expect(d.memberCount).toBe(3);
    expect(d.access).toMatchObject({ standings: false, rail: false, joinKey: "none" });
    expect(d.request).toBeNull();
    expect(JSON.stringify(d)).not.toContain("abcabcabcabc");
  });

  it("outsider of a By request league: the same view, plus their request state", async () => {
    const { db } = world("request");
    const r = await getLeagueDetail(db, LEAGUE, OUTSIDER);
    if (r.status !== 200) throw new Error("status");
    expect(r.data.league.ruleset).toBeNull();
    expect(r.data.access.joinKey).toBe("request");
    expect(r.data.request).toEqual({ kind: "none" });
  });

  it("outsider of a Public league: everything but the code; rail only once confirmed", async () => {
    const open = await getLeagueDetail(world("public").db, LEAGUE, OUTSIDER);
    if (open.status !== 200) throw new Error("status");
    expect(open.data.members).toHaveLength(3);
    expect(open.data.league.rulesetSummary).not.toBeNull();
    expect(open.data.league.inviteCode).toBeNull();
    expect(open.data.access).toMatchObject({ standings: true, rail: false, joinKey: "join" });
    expect(open.data.league.railPublic).toBe(false);
    const confirmed = await getLeagueDetail(world("public", "2026-11-20T10:00:00Z").db, LEAGUE, OUTSIDER);
    if (confirmed.status !== 200) throw new Error("status");
    expect(confirmed.data.access).toMatchObject({ rail: true, live: true, chatSend: true });
  });

  it("a member sees everything, including hidden members, but never the code", async () => {
    const r = await getLeagueDetail(world("invite_only").db, LEAGUE, MEMBER);
    if (r.status !== 200) throw new Error("status");
    expect(r.data.viewer).toBe("member");
    expect(r.data.members).toHaveLength(3);
    expect(r.data.league.inviteCode).toBeNull();
    expect(r.data.league.ruleset).not.toBeNull();
    expect(r.data.showOnProfile).toBe(true);
  });

  it("the admin gets the code, the request count and the banner flag", async () => {
    const r = await getLeagueDetail(world("request", null, { league_join_requests: [{ id: "q1", league_id: LEAGUE, requester_id: OUTSIDER, status: "pending", shadow: false, created_at: new Date().toISOString() }] }).db, LEAGUE, ADMIN);
    if (r.status !== 200) throw new Error("status");
    expect(r.data.viewer).toBe("admin");
    expect(r.data.league.inviteCode).toBe("abcabcabcabc");
    expect(r.data.pendingRequests).toBe(1);
    const pub = await getLeagueDetail(world("public").db, LEAGUE, ADMIN);
    if (pub.status !== 200) throw new Error("status");
    expect(pub.data.league.railConfirmPending).toBe(true);
  });
});

describe("submitJoinRequest", () => {
  it("404-equivalent for an unknown league and for Invite only; use_join for Public", async () => {
    expect(await submitJoinRequest(world("invite_only").db, LEAGUE, OUTSIDER, NOW)).toBe("not_found");
    expect(await submitJoinRequest(world("request").db, "99990000-0000-4000-8000-000000000009", OUTSIDER, NOW)).toBe("not_found");
    expect(await submitJoinRequest(world("public").db, LEAGUE, OUTSIDER, NOW)).toBe("use_join");
  });

  it("a member gets `member`, nothing written", async () => {
    const w = world("request");
    expect(await submitJoinRequest(w.db, LEAGUE, MEMBER, NOW)).toBe("member");
    expect(w.state.writes).toHaveLength(0);
  });

  it("writes one pending row, and a second press is idempotent", async () => {
    const w = world("request");
    expect(await submitJoinRequest(w.db, LEAGUE, OUTSIDER, NOW)).toBe("requested");
    expect(w.state.writes).toHaveLength(1);
    expect(w.state.writes[0].values).toMatchObject({ league_id: LEAGUE, requester_id: OUTSIDER, status: "pending" });
    expect(await submitJoinRequest(w.db, LEAGUE, OUTSIDER, NOW)).toBe("requested");
    expect(w.state.writes).toHaveLength(1);
  });

  it("a blocked requester gets the normal answer and a SHADOW row is stored (either direction)", async () => {
    for (const edge of [{ iBlocked: false, blockedMe: true }, { iBlocked: true, blockedMe: false }]) {
      blocks.value = edge;
      const w = world("request");
      expect(await submitJoinRequest(w.db, LEAGUE, OUTSIDER, NOW)).toBe("requested");
      expect(w.state.writes).toHaveLength(1);
      expect(w.state.writes[0].values).toMatchObject({ requester_id: OUTSIDER, status: "pending", shadow: true });
    }
  });

  it("an unblocked request is not shadow", async () => {
    const w = world("request");
    await submitJoinRequest(w.db, LEAGUE, OUTSIDER, NOW);
    expect(w.state.writes[0].values).toMatchObject({ shadow: false });
  });

  it("a shadow row stays shadow when revived after the block is gone", async () => {
    blocks.value = { iBlocked: false, blockedMe: false };
    const w = world("request", null, {
      league_join_requests: [{
        id: "q1", league_id: LEAGUE, requester_id: OUTSIDER, status: "withdrawn", shadow: true,
        created_at: new Date(NOW.getTime() - 5 * 86_400_000).toISOString(), decided_at: new Date(NOW.getTime() - 4 * 86_400_000).toISOString(),
      }],
    });
    expect(await submitJoinRequest(w.db, LEAGUE, OUTSIDER, NOW)).toBe("requested");
    expect(w.state.writes[0]).toMatchObject({ op: "update", values: { status: "pending", shadow: true } });
  });

  it("a declined requester waits out the cooldown, then revives the same row", async () => {
    const declined = (daysAgo: number) => ({
      id: "q1", league_id: LEAGUE, requester_id: OUTSIDER, status: "declined", shadow: false,
      created_at: new Date(NOW.getTime() - 40 * 86_400_000).toISOString(),
      decided_at: new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString(),
    });
    const early = world("request", null, { league_join_requests: [declined(3)] });
    expect(await submitJoinRequest(early.db, LEAGUE, OUTSIDER, NOW)).toBe("cooldown");
    expect(early.state.writes).toHaveLength(0);
    const late = world("request", null, { league_join_requests: [declined(15)] });
    expect(await submitJoinRequest(late.db, LEAGUE, OUTSIDER, NOW)).toBe("requested");
    expect(late.state.writes[0]).toMatchObject({ op: "update", values: { status: "pending", decided_at: null } });
  });

  it("maps the trigger caps to fixed outcomes", async () => {
    const full = world("request");
    full.state.failWith.league_join_requests = { code: "P0001", message: "league request queue is full" };
    expect(await submitJoinRequest(full.db, LEAGUE, OUTSIDER, NOW)).toBe("request_limit");
    const busy = world("request");
    busy.state.failWith.league_join_requests = { code: "P0001", message: "too many pending join requests" };
    expect(await submitJoinRequest(busy.db, LEAGUE, OUTSIDER, NOW)).toBe("too_many_requests");
  });

  it("an unexpired pending row of the same player is not duplicated; an expired one is revived", async () => {
    const old = world("request", null, {
      league_join_requests: [{ id: "q1", league_id: LEAGUE, requester_id: OUTSIDER, status: "pending", shadow: false, created_at: new Date(NOW.getTime() - 31 * 86_400_000).toISOString(), decided_at: null }],
    });
    expect(await submitJoinRequest(old.db, LEAGUE, OUTSIDER, NOW)).toBe("requested");
    expect(old.state.writes[0].op).toBe("update");
  });
});

describe("the admin queue and decisions", () => {
  const pending = (id: string, who: string, daysAgo = 1) => ({
    id, league_id: LEAGUE, requester_id: who, status: "pending", shadow: false,
    created_at: new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString(), decided_at: null,
  });

  it("lists pending requests with the narrow player shape and no ids of players", async () => {
    const w = world("request", null, { league_join_requests: [pending("q1", OUTSIDER), pending("q2", HIDDEN, 40)] });
    const list = await listPendingRequests(w.db, LEAGUE, NOW);
    expect(list).toHaveLength(1);
    expect(Object.keys(list![0].player).sort()).toEqual(["avatar", "gamesPlayed", "memberSince", "name"]);
    expect(JSON.stringify(list)).not.toContain(OUTSIDER);
  });

  it("accept inserts the member through the one insert path and records the inviter", async () => {
    const w = world("request", null, { league_join_requests: [pending("q1", OUTSIDER)] });
    expect(await decideRequest(w.db, { id: LEAGUE, adminId: ADMIN }, "q1", "accept", NOW)).toBe("ok");
    expect(w.state.writes.find((x) => x.table === "league_members")?.values).toMatchObject({ league_id: LEAGUE, profile_id: OUTSIDER, role: "member" });
    expect(recorded.calls).toEqual([[OUTSIDER, ADMIN]]);
    expect(w.state.tables.league_join_requests[0]).toMatchObject({ status: "accepted", decided_by: ADMIN });
    // a repeat is idempotent
    expect(await decideRequest(w.db, { id: LEAGUE, adminId: ADMIN }, "q1", "accept", NOW)).toBe("already");
  });

  it("a cap failure on accept leaves the request pending", async () => {
    const w = world("request", null, { league_join_requests: [pending("q1", OUTSIDER)] });
    w.state.failWith.league_members = { code: "P0001", message: "league is full" };
    expect(await decideRequest(w.db, { id: LEAGUE, adminId: ADMIN }, "q1", "accept", NOW)).toBe("full");
    expect(w.state.tables.league_join_requests[0].status).toBe("pending");
  });

  it("decline marks the row, adds no member; unknown, other-league and expired rows are not found", async () => {
    const w = world("request", null, { league_join_requests: [pending("q1", OUTSIDER), pending("q3", HIDDEN, 40)] });
    expect(await decideRequest(w.db, { id: LEAGUE, adminId: ADMIN }, "q1", "decline", NOW)).toBe("ok");
    expect(w.state.writes.some((x) => x.table === "league_members")).toBe(false);
    expect(await decideRequest(w.db, { id: LEAGUE, adminId: ADMIN }, "nope", "decline", NOW)).toBe("not_found");
    expect(await decideRequest(w.db, { id: "other", adminId: ADMIN }, "q1", "decline", NOW)).toBe("not_found");
    expect(await decideRequest(w.db, { id: LEAGUE, adminId: ADMIN }, "q3", "accept", NOW)).toBe("not_found");
    // a declined request cannot be accepted afterwards
    expect(await decideRequest(w.db, { id: LEAGUE, adminId: ADMIN }, "q1", "accept", NOW)).toBe("not_found");
  });
});

describe("loadProfileLeagues", () => {
  it("lists only memberships that show the league, with name and level only", async () => {
    const { loadProfileLeagues } = await import("@/lib/follows/load");
    const w = world("request");
    expect(await loadProfileLeagues(w.db, MEMBER)).toEqual([{ id: LEAGUE, name: "Night", level: "request" }]);
    expect(await loadProfileLeagues(w.db, HIDDEN)).toEqual([]);
  });
});

describe("setShowOnProfile", () => {
  it("changes the own membership row only; a non-member is not_member", async () => {
    const w = world("invite_only");
    expect(await setShowOnProfile(w.db, LEAGUE, HIDDEN, true)).toBe("ok");
    expect(w.state.tables.league_members.find((m) => m.profile_id === HIDDEN)?.show_on_profile).toBe(true);
    expect(await setShowOnProfile(w.db, LEAGUE, OUTSIDER, true)).toBe("not_member");
  });
});
