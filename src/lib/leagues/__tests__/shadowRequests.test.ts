import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryDb } from "./memoryDb";

const blocks = vi.hoisted(() => ({ value: { iBlocked: false, blockedMe: false } }));
vi.mock("@/lib/moderation/load", () => ({ blockEdges: async () => blocks.value }));
vi.mock("@/lib/invites/recordInviter", () => ({ recordInviter: async () => {} }));

import { getLeagueDetail } from "@/lib/game/leagues";
import {
  countPendingRequests,
  decideRequest,
  listMyJoinRequests,
  listPendingRequests,
  myRequestState,
  submitJoinRequest,
  withdrawRequest,
} from "../requestsLoad";

const LEAGUE = "11110000-0000-4000-8000-000000000001";
const ADMIN = "a0000000-0000-4000-8000-00000000000a";
const OUTSIDER = "b0000000-0000-4000-8000-00000000000b";
const OTHER = "e0000000-0000-4000-8000-00000000000e";
const NOW = new Date("2026-11-20T12:00:00Z");
const DAY = 86_400_000;

function world() {
  const profiles = [ADMIN, OUTSIDER, OTHER].map((id) => ({
    id, display_name: "P", avatar: "punk", avatar_upload_status: null, avatar_upload_token: null, created_at: "2026-01-01T00:00:00Z",
  }));
  return memoryDb(
    {
      leagues: [{ id: LEAGUE, name: "Night", visibility: "request", ruleset: { deckCount: 1, cards: {}, timers: { turnMs: 1000 } }, admin_id: ADMIN, invite_code: "abc", rail_public_at: null }],
      league_members: [{ league_id: LEAGUE, profile_id: ADMIN, role: "admin", joined_at: "1", show_on_profile: true }],
      profiles,
      league_join_requests: [],
      game_results: [],
    },
    { league_members: (r) => ({ ...r, profile: profiles.find((p) => p.id === r.profile_id) }) },
  );
}

const EDGES = {
  none: { iBlocked: false, blockedMe: false },
  "admin blocked requester": { iBlocked: false, blockedMe: true },
  "requester blocked admin": { iBlocked: true, blockedMe: false },
} as const;

/** Everything the REQUESTER can observe, with ids and clock-dependent values removed. */
async function requesterViews(db: never, now: Date) {
  const norm = (x: unknown) => JSON.parse(JSON.stringify(x, (k, v) => (k === "id" || k === "since" || k === "createdAt" ? "~" : v)));
  return norm({
    state: await myRequestState(db, LEAGUE, OUTSIDER, now),
    list: await listMyJoinRequests(db, OUTSIDER, now),
  });
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("requester views are identical with and without a block edge", () => {
  it("the three journeys are equal to each other", async () => {
    const outputs: string[] = [];
    for (const edge of Object.values(EDGES)) {
      blocks.value = edge;
      const w = world();
      const parts = [await submitJoinRequest(w.db, LEAGUE, OUTSIDER, NOW), await requesterViews(w.db, NOW)];
      const id = (w.state.tables.league_join_requests[0] as { id: string }).id;
      await withdrawRequest(w.db, id, OUTSIDER);
      parts.push(await requesterViews(w.db, NOW), await submitJoinRequest(w.db, LEAGUE, OUTSIDER, NOW), await requesterViews(w.db, NOW));
      parts.push(await requesterViews(w.db, new Date(NOW.getTime() + 31 * DAY)));
      outputs.push(JSON.stringify(parts));
    }
    expect(new Set(outputs).size).toBe(1);
  });

  it("the same caps answer a blocked and an unblocked requester alike", async () => {
    for (const edge of Object.values(EDGES)) {
      blocks.value = edge;
      const full = world();
      full.state.failWith.league_join_requests = { code: "P0001", message: "league request queue is full" };
      expect(await submitJoinRequest(full.db, LEAGUE, OUTSIDER, NOW)).toBe("request_limit");
      const busy = world();
      busy.state.failWith.league_join_requests = { code: "P0001", message: "too many pending join requests" };
      expect(await submitJoinRequest(busy.db, LEAGUE, OUTSIDER, NOW)).toBe("too_many_requests");
    }
  });
});

describe("admin views never include shadow rows", () => {
  it("queue, count, the league page and accept/decline by id ignore a shadow request", async ({ onTestFinished }) => {
    // getLeagueDetail reads the clock internally, unlike the helpers passed NOW.
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    onTestFinished(() => { vi.useRealTimers(); });
    blocks.value = EDGES["admin blocked requester"];
    const w = world();
    await submitJoinRequest(w.db, LEAGUE, OUTSIDER, NOW);
    blocks.value = EDGES.none;
    await submitJoinRequest(w.db, LEAGUE, OTHER, NOW); // a normal one, for contrast
    const rows = w.state.tables.league_join_requests as { id: string; requester_id: string; shadow: boolean }[];
    const shadow = rows.find((r) => r.requester_id === OUTSIDER)!;
    expect(shadow.shadow).toBe(true);
    expect(rows.find((r) => r.requester_id === OTHER)!.shadow).toBe(false);

    const queue = await listPendingRequests(w.db, LEAGUE, NOW);
    expect(queue).toHaveLength(1);
    expect(await countPendingRequests(w.db, LEAGUE, NOW)).toBe(1);
    const detail = await getLeagueDetail(w.db, LEAGUE, ADMIN);
    if (detail.status !== 200) throw new Error("status");
    expect(detail.data.pendingRequests).toBe(1);

    // by id: the uniform not_found, nothing written, the row untouched
    const before = w.state.writes.length;
    expect(await decideRequest(w.db, { id: LEAGUE, adminId: ADMIN }, shadow.id, "accept", NOW)).toBe("not_found");
    expect(await decideRequest(w.db, { id: LEAGUE, adminId: ADMIN }, shadow.id, "decline", NOW)).toBe("not_found");
    expect(w.state.writes).toHaveLength(before);
    expect(w.state.tables.league_members).toHaveLength(1);
    expect(shadow).toMatchObject({ status: "pending", shadow: true });
  });

  it("a request made after the block is removed is still hidden when it revives a shadow row", async () => {
    blocks.value = EDGES["requester blocked admin"];
    const w = world();
    await submitJoinRequest(w.db, LEAGUE, OUTSIDER, NOW);
    const id = (w.state.tables.league_join_requests[0] as { id: string }).id;
    await withdrawRequest(w.db, id, OUTSIDER);
    blocks.value = EDGES.none;
    await submitJoinRequest(w.db, LEAGUE, OUTSIDER, NOW);
    expect(await listPendingRequests(w.db, LEAGUE, NOW)).toEqual([]);
    expect(await countPendingRequests(w.db, LEAGUE, NOW)).toBe(0);
  });
});
