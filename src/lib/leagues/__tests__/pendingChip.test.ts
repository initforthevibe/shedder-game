import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryDb } from "./memoryDb";

const ME = "a0000000-0000-4000-8000-00000000000a";
const L_ADMIN = "11110000-0000-4000-8000-000000000001";
const L_ADMIN_2 = "11110000-0000-4000-8000-000000000002";
const L_MEMBER = "11110000-0000-4000-8000-000000000003";
const NOW = new Date("2026-11-20T12:00:00Z");
const DAY = 86_400_000;
const ago = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString();

const world = vi.hoisted(() => ({ db: null as unknown, user: null as { id: string } | null }));

vi.mock("@/lib/game/api", () => ({
  requireUser: async () => world.user,
  jsonError: (status: number, error: string) => Response.json({ error }, { status }),
  createServiceClient: () => world.db,
}));

import { GET } from "@/app/api/leagues/mine/route";
import { countPendingRequestsFor } from "../requestsLoad";
import { requestsChipLabel, tallyByLeague } from "../requests";

const ruleset = { deckCount: 1, cards: {}, timers: { turnMs: 1000 } };
const req = (league_id: string, status: string, created_at: string, shadow = false) => ({
  id: `${league_id}-${status}-${created_at}-${shadow}`,
  league_id,
  requester_id: "x",
  status,
  created_at,
  shadow,
});

function build(requests: ReturnType<typeof req>[]) {
  const leagues = [L_ADMIN, L_ADMIN_2, L_MEMBER].map((id, i) => ({ id, name: `L${i}`, visibility: "request", ruleset }));
  return memoryDb(
    {
      leagues,
      league_members: [
        { league_id: L_ADMIN, profile_id: ME, role: "admin", show_on_profile: true },
        { league_id: L_ADMIN_2, profile_id: ME, role: "admin", show_on_profile: true },
        { league_id: L_MEMBER, profile_id: ME, role: "member", show_on_profile: true },
      ],
      league_join_requests: requests,
    },
    { league_members: (r) => ({ ...r, league: leagues.find((l) => l.id === r.league_id) }) },
  );
}

describe("requestsChipLabel", () => {
  it("says N requests, one request, and nothing for zero or a missing count", () => {
    expect(requestsChipLabel(3)).toBe("3 requests");
    expect(requestsChipLabel(1)).toBe("1 request");
    expect(requestsChipLabel(0)).toBeNull();
    expect(requestsChipLabel(undefined)).toBeNull();
    expect(requestsChipLabel(null)).toBeNull();
    expect(requestsChipLabel(-2)).toBeNull();
    expect(requestsChipLabel(Number.NaN)).toBeNull();
  });
});

describe("tallyByLeague", () => {
  it("groups rows by league", () => {
    const t = tallyByLeague([{ league_id: "a" }, { league_id: "b" }, { league_id: "a" }]);
    expect([...t]).toEqual([["a", 2], ["b", 1]]);
  });
});

describe("countPendingRequestsFor", () => {
  it("counts pending, non-shadow, unexpired requests per league in one query", async () => {
    const { db } = build([
      req(L_ADMIN, "pending", ago(1)),
      req(L_ADMIN, "pending", ago(29)),
      req(L_ADMIN, "pending", ago(31)), // expired
      req(L_ADMIN, "pending", ago(2), true), // shadow (a block edge): never counted
      req(L_ADMIN, "declined", ago(2)),
      req(L_ADMIN, "accepted", ago(2)),
      req(L_ADMIN_2, "pending", ago(3)),
      req(L_MEMBER, "pending", ago(3)), // not asked for
    ]);
    const counts = await countPendingRequestsFor(db, [L_ADMIN, L_ADMIN_2], NOW);
    expect(counts?.get(L_ADMIN)).toBe(2);
    expect(counts?.get(L_ADMIN_2)).toBe(1);
    expect(counts?.has(L_MEMBER)).toBe(false);
  });

  it("asks nothing when there is no league to count", async () => {
    const w = build([]);
    const spy = vi.spyOn(w.db as { from: (t: string) => unknown }, "from");
    expect((await countPendingRequestsFor(w.db, [], NOW))?.size).toBe(0);
    expect(spy).not.toHaveBeenCalled();
  });

  it("asks ONE grouped query for all leagues, not one per league", async () => {
    const w = build([req(L_ADMIN, "pending", ago(1))]);
    const spy = vi.spyOn(w.db as { from: (t: string) => unknown }, "from");
    await countPendingRequestsFor(w.db, [L_ADMIN, L_ADMIN_2], NOW);
    expect(spy.mock.calls.filter((c) => c[0] === "league_join_requests")).toHaveLength(1);
  });
});

describe("GET /api/leagues/mine", () => {
  beforeEach(() => {
    world.user = { id: ME };
  });

  it("adds pendingRequests for leagues the viewer admins only, with one query on the requests table", async ({ onTestFinished }) => {
    // GET checks expiry against the system clock, while ago() uses NOW.
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    onTestFinished(() => { vi.useRealTimers(); });
    const w = build([
      req(L_ADMIN, "pending", ago(1)),
      req(L_ADMIN, "pending", ago(2)),
      req(L_ADMIN, "pending", ago(2), true),
      req(L_MEMBER, "pending", ago(1)),
    ]);
    world.db = w.db;
    const spy = vi.spyOn(w.db as { from: (t: string) => unknown }, "from");
    const res = await GET();
    expect(res.status).toBe(200);
    const { leagues } = (await res.json()) as { leagues: { id: string; role: string; pendingRequests?: number }[] };
    const byId = new Map(leagues.map((l) => [l.id, l]));
    expect(byId.get(L_ADMIN)?.pendingRequests).toBe(2);
    expect(byId.get(L_ADMIN_2)?.pendingRequests).toBe(0);
    // a plain member never gets the field, even though a request row exists for that league
    expect("pendingRequests" in (byId.get(L_MEMBER) ?? {})).toBe(false);
    expect(spy.mock.calls.filter((c) => c[0] === "league_join_requests")).toHaveLength(1);
  });

  it("a viewer who administers nothing triggers no requests query", async () => {
    const w = build([req(L_ADMIN, "pending", ago(1))]);
    (w.state.tables.league_members as { role: string }[]).forEach((m) => (m.role = "member"));
    world.db = w.db;
    const spy = vi.spyOn(w.db as { from: (t: string) => unknown }, "from");
    const body = (await (await GET()).json()) as { leagues: Record<string, unknown>[] };
    expect(body.leagues.every((l) => !("pendingRequests" in l))).toBe(true);
    expect(spy.mock.calls.filter((c) => c[0] === "league_join_requests")).toHaveLength(0);
  });
});
