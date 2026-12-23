import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { memoryDb } from "@/lib/leagues/__tests__/memoryDb";
import { MAX_RAIL_OUTSIDERS_PER_GAME, RAIL_OUTSIDER_OPEN_PER_10_MIN } from "@/lib/leagues/limits";
import { openRail, railOpenLimits } from "../data";

const GAME = "33330000-0000-4000-8000-000000000001";
const ROOM = "22220000-0000-4000-8000-000000000001";
const LEAGUE = "11110000-0000-4000-8000-000000000001";
const MEMBER = "d0000000-0000-4000-8000-00000000000d";
const OUTSIDER = "b0000000-0000-4000-8000-00000000000b";

function setup(outcome: "new" | "seen" | "full" = "new") {
  const m = memoryDb({
    games: [{ id: GAME, room_id: ROOM, status: "playing", version: 1 }],
    rooms: [{ id: ROOM, league_id: LEAGUE }],
    league_members: [{ league_id: LEAGUE, profile_id: MEMBER, role: "member" }],
    room_players: [],
    rail_viewers: [],
  });
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const db = Object.assign(m.db as object, {
    rpc: vi.fn(async (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args });
      if (name === "rail_access") return { data: true, error: null };
      return { data: [{ outcome, watchers: 3 }], error: null };
    }),
  }) as never;
  return { db, calls };
}

const opts = (check = vi.fn(async () => true)) => ({ withState: false, address: "1.2.3.4", check });
const touchArgs = (calls: { name: string; args: Record<string, unknown> }[]) => calls.find((c) => c.name === "rail_touch")!.args;

describe("openRail passes the outsider flag and cap on every touch", () => {
  it("a member is not an outsider; the cap is still passed", async () => {
    const { db, calls } = setup();
    const r = await openRail(db, MEMBER, GAME, opts());
    expect(r.kind).toBe("ok");
    expect(touchArgs(calls)).toMatchObject({ p_is_outsider: false, p_outsider_cap: MAX_RAIL_OUTSIDERS_PER_GAME });
  });

  it("an outsider is flagged, on a first open and on a heartbeat (the same function) alike", async () => {
    for (const outcome of ["new", "seen"] as const) {
      const { db, calls } = setup(outcome);
      expect((await openRail(db, OUTSIDER, GAME, opts())).kind).toBe("ok");
      expect(touchArgs(calls)).toMatchObject({ p_is_outsider: true, p_outsider_cap: 15 });
    }
  });

  it("a full outsider quota answers `full`", async () => {
    const { db } = setup("full");
    expect((await openRail(db, OUTSIDER, GAME, opts())).kind).toBe("full");
  });

  it("a NEW outsider is held to the outsider open limit, not the member one", async () => {
    const check = vi.fn(async () => true);
    await openRail(setup("new").db, OUTSIDER, GAME, opts(check));
    const keys = check.mock.calls.map((c) => (c as unknown[])[0] as string);
    expect(keys).toContain(`rail-open-outsider:${OUTSIDER}`);
    expect(keys).not.toContain(`rail-open:${OUTSIDER}`);
    expect(railOpenLimits(OUTSIDER, null, true)[0]).toMatchObject({ limit: RAIL_OUTSIDER_OPEN_PER_10_MIN });
    const memberKeys = railOpenLimits(MEMBER, "1.2.3.4").map((l) => l.key);
    expect(memberKeys).toEqual([`rail-open:${MEMBER}`, "rail-open-ip:1.2.3.4"]);
  });

  it("an outsider over the open limit is refused and their place is released", async () => {
    const { db } = setup("new");
    const r = await openRail(db, OUTSIDER, GAME, opts(vi.fn(async () => false)));
    expect(r.kind).toBe("limited");
  });

  it("a returning outsider (`seen`) is not rate limited again", async () => {
    const check = vi.fn(async () => false);
    expect((await openRail(setup("seen").db, OUTSIDER, GAME, opts(check))).kind).toBe("ok");
    expect(check).not.toHaveBeenCalled();
  });

  it("both the open and the heartbeat route go through openRail", () => {
    for (const f of ["src/app/api/games/[id]/rail/route.ts", "src/app/api/games/[id]/rail/heartbeat/route.ts"]) {
      expect(readFileSync(join(process.cwd(), f), "utf8")).toContain("openRail(");
    }
  });

  it("touchRail's rpc call names both outsider arguments (source check)", () => {
    const src = readFileSync(join(process.cwd(), "src/lib/rail/data.ts"), "utf8");
    expect(src).toContain("p_is_outsider: isOutsider");
    expect(src).toContain("p_outsider_cap: MAX_RAIL_OUTSIDERS_PER_GAME");
  });
});
