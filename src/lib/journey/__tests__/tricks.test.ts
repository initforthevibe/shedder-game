import { expect, test } from "vitest";
import { createGame, isViolation, type ApplyResult, type Card, type Rank } from "@/engine";
import { journeyTable } from "../table";
import { available, equip, ownedTricks, trickGrant } from "../tricks";
import { playTrick, storyAction, trickOptions, type StoryState } from "../trickPlay";
import { parseJourneySave } from "../recovery";
import { journeyResult } from "../result";
import { ZERO_POWER_UPS } from "../powerUps";

const table = journeyTable(1, 1, () => 0, { equipped: ["lucky", "peek"] })!;
const deal = (): StoryState =>
  createGame({ config: table.config, playerIds: table.seats.map((s) => s.profile_id), seed: "tricks" });
function turn() {
  const s = deal();
  s.phase = "turn";
  s.activeSeat = 0;
  return s;
}
function next(r: ApplyResult): StoryState {
  if (isViolation(r)) throw Error(r.error);
  return r.state;
}
const card = (rank: Rank, id: string = rank): Card => ({ rank, id, suit: "C" });
function restore(state: StoryState) {
  return parseJourneySave(
    JSON.stringify({ v: 1, table, before: {}, deal: { state, savedAt: 100, plan: null, visits: [] } }),
  );
}

test("permanent unlocks, two distinct choices and no unusable Joker tricks", () => {
  const owned = ownedTricks({ 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }, ["swap", "lucky"]);
  expect(new Set(owned).size).toBe(8);
  expect(available(table.level, owned)).not.toContain("blockers");
  expect(equip(["swap", "swap", "lucky", "peek"], owned)).toEqual(["swap", "lucky"]);
  expect(journeyTable(1, 1, () => 0, { equipped: ["peek", "draws", "swap"] })!.equipped).toEqual(["peek", "draws"]);
  expect(trickGrant(["draws", "blockers"])).toEqual({ blockers: 1, draws: 1, startJoker: false });
});

test("Mulligan exchanges without replacement, once and only before lock", () => {
  const s = deal();
  const ids = s.seats[0].hand.map((c) => c.id);
  const move = (from: StoryState, chosen = ids) => playTrick(from, ["mulligan"], { kind: "mulligan", ids: chosen }, 0);
  expect(isViolation(move(s, [ids[0], ids[0]]))).toBe(true);
  expect(isViolation(move(turn()))).toBe(true);
  const r = next(move(s));
  expect(r.seats[0].hand).toEqual(s.drawPile.slice(-3).reverse());
  expect(r.drawPile).toHaveLength(s.drawPile.length);
  expect(
    isViolation(
      move(
        r,
        r.seats[0].hand.map((c) => c.id),
      ),
    ),
  ).toBe(true);
});

test("Sneak Peek follows the chosen card through reload, never flips it or grants a second look", () => {
  const s = turn();
  const move = { kind: "peek", index: 1 } as const;
  expect(isViolation(playTrick(s, [], move, 0))).toBe(true);
  const r = next(playTrick(s, ["peek"], move, 0));
  const resumed = restore(r)!.deal.state;
  expect(trickOptions(resumed, ["peek"]).known?.card).toEqual(s.seats[0].hole[1]);
  expect(isViolation(playTrick(resumed, ["peek"], move, 0))).toBe(true);
  expect(s.tricks).toBeUndefined();
});

test("Second Thoughts trades across zones and leaves the turn in place", () => {
  const s = turn(),
    me = s.seats[0];
  const move = { kind: "swap", hand: me.hand[0].id, up: me.faceUp[0].id } as const;
  const r = next(playTrick(s, ["swap"], move, 0));
  expect(r.seats[0].hand[0]).toEqual(me.faceUp[0]);
  expect(r.seats[0].faceUp[0]).toEqual(me.hand[0]);
  expect(r.activeSeat).toBe(0);
  expect(trickOptions(r, ["swap"]).swap).toBe(false);
});

test("Lucky Draw works with playable cards once on your own turn while the deck lasts", () => {
  const s = turn();
  const draw = (state: StoryState) => playTrick(state, ["lucky"], { kind: "lucky" }, 0);
  expect(isViolation(draw({ ...s, activeSeat: 1 }))).toBe(true);
  expect(isViolation(draw({ ...s, drawPile: [] }))).toBe(true);
  expect(isViolation(draw(deal()))).toBe(true);
  const saved = restore(next(draw(s)))!.deal.state;
  const chosen = next(playTrick(saved, ["lucky"], { kind: "choose", index: 0 }, 0));
  expect(isViolation(draw(chosen))).toBe(true);
});

test("Lucky Draw commits before revealing, restores choices, blocks other moves and keeps deck order", () => {
  const s = turn(),
    me = s.seats[0];
  const pool = [...me.hand, ...s.drawPile];
  me.hand = pool.filter((c) => c.rank === "3" || c.rank === "4").slice(0, 3);
  s.pile = [pool.find((c) => c.rank === "K")!];
  s.drawPile = pool.filter((c) => !me.hand.includes(c) && !s.pile.includes(c));
  const r = next(playTrick(s, ["lucky"], { kind: "lucky" }, 0));
  const saved = restore(r)!.deal.state;
  expect(trickOptions(saved, ["lucky"]).choices).toEqual(s.drawPile.slice(-3).reverse());
  expect(isViolation(storyAction(saved, { type: "pickUpPile", seat: 0 }))).toBe(true);
  const result = next(playTrick(saved, ["lucky"], { kind: "choose", index: 1 }, 0));
  expect(result.seats[0].hand.at(-1)).toEqual(s.drawPile.at(-2));
  expect(result.drawPile.at(-1)).toEqual(s.drawPile.at(-1));
  expect(restore(result)).toBeTruthy();
  expect(result.tricks?.used).toEqual(["lucky"]);
});

test("Second Chance retries a different card, and only a failed first flip uses it", () => {
  const s = turn(),
    me = s.seats[0];
  me.hand = [];
  me.faceUp = [];
  me.hole = [card("3"), card("K"), card("4")];
  s.pile = [card("Q")];
  s.drawPile = [];
  const attempt = (first: number, second: number) => playTrick(s, ["retry"], { kind: "retry", first, second }, 0);
  expect(isViolation(attempt(0, 0))).toBe(true);
  expect(next(attempt(1, 0)).tricks?.used).toEqual([]);
  const r = next(attempt(0, 1));
  expect(r.tricks?.used).toEqual(["retry"]);
  expect(r.seats[0].hole).toEqual([card("3"), card("4")]);
  expect(next(attempt(0, 2)).seats[0].hand).toEqual([card("Q"), card("4")]);
});

test("only an unavoidable pickup after your play earns Second Thoughts", () => {
  const s = turn();
  s.seats[0].hand = [card("K")];
  const r = next(storyAction(s, { type: "playCards", seat: 0, cardIds: ["K"] }));
  const take = () => next(storyAction(r, { type: "pickUpPile", seat: r.activeSeat })).tricks?.earned;
  r.seats[r.activeSeat].hand = [card("2")];
  expect(take()).toEqual([]);
  r.seats[r.activeSeat].hand = [card("4")];
  expect(take()).toEqual(["swap"]);
  r.tricks!.lastActor = 2;
  expect(take()).toEqual([]);
});

test("Lucky Draw counts the whole burned pile including the burn card", () => {
  const s = turn();
  s.seats[0].hand = [card("10")];
  const burn = () => next(storyAction(s, { type: "playCards", seat: 0, cardIds: ["10"] })).tricks?.earned;
  s.pile = Array.from({ length: 9 }, (_, i) => card(i % 2 ? "3" : "4", String(i)));
  expect(burn()).toEqual([]);
  s.pile.push(card("K"));
  expect(burn()).toEqual(["lucky"]);
});

test("only actual use limits regular tables to one star", () => {
  const score = (otherUses: number) =>
    journeyResult({
      level: 1,
      star: 1,
      finishedOrder: ["you"],
      players: 4,
      before: {},
      seen: new Set(),
      used: { ...ZERO_POWER_UPS, otherUses },
    })?.earned;
  expect(score(0)).toBe(3);
  expect(score(1)).toBe(1);
});
