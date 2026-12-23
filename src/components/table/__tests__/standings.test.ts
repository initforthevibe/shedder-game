import { describe, expect, test } from "vitest";
import { standings } from "../standings";

const P = (id: string, name: string, avatar = "frog") => ({ profile_id: id, display_name: name, avatar });
const players = [P("aaaaaaaa-1", "Ann"), P("bbbbbbbb-2", "Bo", "punk"), P("cccccccc-3", "Cy"), P("dddddddd-4", "Di")];

describe("standings", () => {
  test("four players: 4, 2, 1, 0, winner first and shithead last", () => {
    const s = standings(["bbbbbbbb-2", "aaaaaaaa-1", "dddddddd-4", "cccccccc-3"], players);
    expect(s.map((r) => r.points)).toEqual([4, 2, 1, 0]);
    expect(s.map((r) => r.position)).toEqual([1, 2, 3, 4]);
    expect(s.map((r) => r.isWinner)).toEqual([true, false, false, false]);
    expect(s.map((r) => r.isShithead)).toEqual([false, false, false, true]);
    expect(s[0]).toMatchObject({ playerId: "bbbbbbbb-2", name: "Bo", avatar: "punk" });
  });
  test("three players: 4, 2, 0", () => {
    const s = standings(["aaaaaaaa-1", "bbbbbbbb-2", "cccccccc-3"], players);
    expect(s.map((r) => r.points)).toEqual([4, 2, 0]);
    expect(s[2].isShithead).toBe(true);
  });
  test("two players: 4, 0", () => {
    const s = standings(["aaaaaaaa-1", "bbbbbbbb-2"], players);
    expect(s.map((r) => r.points)).toEqual([4, 0]);
    expect(s.map((r) => r.isShithead)).toEqual([false, true]);
  });
  test("one id only: a winner, no shithead", () => {
    const s = standings(["aaaaaaaa-1"], players);
    expect(s).toHaveLength(1);
    expect(s[0].isWinner).toBe(true);
    expect(s[0].isShithead).toBe(false);
    expect(s[0].points).toBe(0);
  });
  test("an id with no player row (a removed account) is Removed player", () => {
    const s = standings(["zzzzzzzz-9999", "aaaaaaaa-1"], players);
    expect(s[0].name).toBe("Removed player");
    expect(s[0].avatar).toBe("♠");
  });
  test("nothing finished: no rows", () => {
    expect(standings([], players)).toEqual([]);
  });
});
