import { describe, expect, it, vi } from "vitest";
import {
  railAudience,
  railMenuHint,
  railNotice,
  railStateOf,
  railSwitchHint,
  railSwitchLabel,
  railWatchable,
  roomLeagueRailOf,
} from "../lobbyNotice";
import { loadRoomLeagueRail } from "../roomLeagueData";
import { memoryDb } from "@/lib/leagues/__tests__/memoryDb";

const rail = (visibility: unknown, railPublicAt: string | null, over: { railEnabled?: boolean; outsiderSeated?: boolean } = {}) =>
  roomLeagueRailOf({ railEnabled: true, outsiderSeated: false, visibility, railPublicAt, ...over });

describe("who can watch, by league level", () => {
  it("Invite only and By request are members only, whatever rail_public_at says", () => {
    for (const level of ["invite_only", "request"]) {
      expect(railStateOf(rail(level, null))).toBe("members");
      expect(railStateOf(rail(level, "2026-11-20T10:00:00Z"))).toBe("members");
    }
  });

  it("Public is members only until the admin confirmed, then members and signed-in players", () => {
    expect(railStateOf(rail("public", null))).toBe("members");
    expect(railStateOf(rail("public", ""))).toBe("members");
    expect(railStateOf(rail("public", "2026-11-20T10:00:00Z"))).toBe("signedIn");
  });

  it("an unknown stored level counts as the strictest one", () => {
    expect(railStateOf(rail("something new", "2026-11-20T10:00:00Z"))).toBe("members");
    expect(rail("something new", null).level).toBe("invite_only");
  });

  it("a non-member seated at the table means the game cannot be watched, at every level", () => {
    for (const [level, at] of [["invite_only", null], ["request", null], ["public", null], ["public", "2026-11-20T10:00:00Z"]] as const) {
      const l = rail(level, at, { outsiderSeated: true });
      expect(railStateOf(l)).toBe("blocked");
      expect(railWatchable(l)).toBe(false);
    }
  });

  it("the host switch off wins over everything", () => {
    expect(railStateOf(rail("public", "2026-11-20T10:00:00Z", { railEnabled: false }))).toBe("off");
    expect(railStateOf(rail("public", null, { railEnabled: false, outsiderSeated: true }))).toBe("off");
    expect(railWatchable(rail("public", null, { railEnabled: false }))).toBe(false);
  });

  it("watchable exactly when the state is an audience", () => {
    expect(railWatchable(rail("invite_only", null))).toBe(true);
    expect(railWatchable(rail("public", "x"))).toBe(true);
  });
});

describe("the copy says who", () => {
  it("every state has its own fixed line and none claims more than the level allows", () => {
    const lines = (["members", "signedIn", "off", "blocked"] as const).map(railNotice);
    expect(new Set(lines).size).toBe(4);
    expect(railNotice("members")).toMatch(/^Only league members/);
    expect(railNotice("members")).not.toMatch(/signed-in/);
    expect(railNotice("signedIn")).toMatch(/signed-in players/);
    expect(railNotice("blocked")).toMatch(/can't be watched/);
  });

  it("the switch label and hint follow the audience and mention a stranger at the table", () => {
    expect(railSwitchLabel("members")).toBe("League members can watch");
    expect(railSwitchLabel("signedIn")).toBe("Members and signed-in players can watch");
    expect(railSwitchHint(true, "members", false)).toMatch(/^Only members of this league/);
    expect(railSwitchHint(true, "members", false)).not.toMatch(/signed-in/);
    expect(railSwitchHint(true, "signedIn", false)).toMatch(/signed-in players/);
    expect(railSwitchHint(true, "members", true)).toMatch(/isn't in the league/);
    expect(railSwitchHint(false, "signedIn", true)).toBe("Off: nobody can watch this table.");
  });

  it("the table menu line names the audience", () => {
    expect(railMenuHint("members")).toMatch(/^League members can watch/);
    expect(railMenuHint("signedIn")).toMatch(/^League members and signed-in players can watch/);
  });

  it("railAudience reads only outsidersWatch", () => {
    expect(railAudience({ outsidersWatch: true })).toBe("signedIn");
    expect(railAudience({ outsidersWatch: false })).toBe("members");
  });
});

const LEAGUE = "11110000-0000-4000-8000-000000000001";
const A = "a0000000-0000-4000-8000-00000000000a";
const B = "b0000000-0000-4000-8000-00000000000b";
const C = "c0000000-0000-4000-8000-00000000000c";

function world(visibility: string, railPublicAt: string | null, members: string[]) {
  return memoryDb({
    leagues: [{ id: LEAGUE, visibility, rail_public_at: railPublicAt }],
    league_members: members.map((m) => ({ league_id: LEAGUE, profile_id: m })),
  });
}

describe("loadRoomLeagueRail", () => {
  it("everyone seated is a member: no outsider, audience from the level", async () => {
    const { db } = world("public", "2026-11-20T10:00:00Z", [A, B]);
    expect(await loadRoomLeagueRail(db, LEAGUE, true, [A, B])).toEqual({
      railEnabled: true,
      level: "public",
      outsidersWatch: true,
      outsiderSeated: false,
    });
  });

  it("a seated non-member is flagged", async () => {
    const { db } = world("request", null, [A, B]);
    const got = await loadRoomLeagueRail(db, LEAGUE, true, [A, B, C]);
    expect(got).toMatchObject({ level: "request", outsidersWatch: false, outsiderSeated: true });
    expect(railStateOf(got)).toBe("blocked");
  });

  it("passes the host's switch through", async () => {
    const { db } = world("invite_only", null, [A]);
    expect((await loadRoomLeagueRail(db, LEAGUE, false, [A])).railEnabled).toBe(false);
  });

  it("a failed league read falls back to the old strictest claim and never says outsiders can watch", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { db } = world("public", "2026-11-20T10:00:00Z", [A]);
    const got = await loadRoomLeagueRail(db, "99990000-0000-4000-8000-000000000009", true, [A]);
    expect(got).toEqual({ railEnabled: true, level: "invite_only", outsidersWatch: false, outsiderSeated: false });
    warn.mockRestore();
  });
});
