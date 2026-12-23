import { describe, expect, it } from "vitest";
import { memoryDb } from "@/lib/leagues/__tests__/memoryDb";
import { getLeagueDetail } from "../leagues";

const RULESET = {
  deckCount: 1,
  cards: { skip8: false, reverseQ: false, nominateA: false, joker: false },
  timers: { turnMs: 60000 },
};

const L1 = "11110000-0000-4000-8000-000000000001";
const ADMIN = "a0000000-0000-4000-8000-00000000000a";
const M1 = "d0000000-0000-4000-8000-00000000000d";
const VISITOR = "b0000000-0000-4000-8000-00000000000b";

/** The league (public) with the given members; the loader's queries run against it. */
function fakeDb(memberIds: string[]) {
  return memoryDb({
    leagues: [{ id: L1, name: "Test", visibility: "public", ruleset: RULESET, admin_id: ADMIN, invite_code: "a1b2c3d4e5f6", rail_public_at: null }],
    league_members: memberIds.map((id, i) => ({
      league_id: L1, profile_id: id, role: id === ADMIN ? "admin" : "member", joined_at: String(i), show_on_profile: true, profile: null,
    })),
  }).db;
}

describe("getLeagueDetail invite code", () => {
  it("gives the code to the league admin", async () => {
    const r = await getLeagueDetail(fakeDb([ADMIN]), L1, ADMIN);
    expect(r.status === 200 && r.data.league.inviteCode).toBe("a1b2c3d4e5f6");
  });
  it("hides the code from an ordinary member", async () => {
    const r = await getLeagueDetail(fakeDb([ADMIN, M1]), L1, M1);
    expect(r.status).toBe(200);
    expect(r.status === 200 && r.data.league.inviteCode).toBeNull();
    expect(r.status === 200 && r.data.isMember).toBe(true);
  });
  it("hides the code from a visitor to a public league", async () => {
    const r = await getLeagueDetail(fakeDb([ADMIN]), L1, VISITOR);
    expect(r.status === 200 && r.data.league.inviteCode).toBeNull();
  });
});
