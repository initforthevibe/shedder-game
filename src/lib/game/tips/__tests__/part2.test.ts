import { describe, expect, test } from "vitest";
import { advancedConfig, standardConfig } from "@/engine";
import type { Card, GameEvent, Rank } from "@/engine";
import { buildRoomConfig } from "../../config";
import { TIPS, TIP_IDS, WINDOW_LINES, WINDOW_LINE_IDS, tipText } from "../catalogue";
import { playedTip } from "../cardTips";
import { nextTip, resolveTip, tipSituation, type TipSituation } from "../nextTip";

const card = (rank: Rank, i = 0): Card => ({ id: `${rank}${i}`, rank, suit: "S" });
const played = (rank: Rank, n = 1): GameEvent => ({ type: "PLAYED", seat: 1, cards: Array.from({ length: n }, (_, i) => card(rank, i)) });
const burned: GameEvent = { type: "PILE_BURNED", bySeat: 1 };

const standard = standardConfig(1);
const advanced = advancedConfig(1);

describe("playedTip: which card tip a delivered batch calls for", () => {
  test("each power card of the Advanced table explains itself by power", () => {
    const want: [Rank, string][] = [
      ["2", "card.reset"], ["5", "card.mirror"], ["7", "card.under"], ["8", "card.skip"], ["Q", "card.reverse"], ["A", "card.nominate"],
    ];
    for (const [rank, id] of want) expect(playedTip([played(rank)], advanced)).toEqual({ id, rank });
  });
  test("a burn card is the burn tip; any other burn is four of a kind", () => {
    expect(playedTip([played("10"), burned], standard)).toEqual({ id: "card.burn", rank: "10" });
    expect(playedTip([played("9", 4), burned], standard)).toEqual({ id: "card.fourKind", rank: null });
  });
  test("a joker is the joker tip only when jokers are in play", () => {
    expect(playedTip([played("JOKER")], advanced)).toEqual({ id: "card.joker", rank: null });
    expect(playedTip([played("JOKER")], standard)).toBeNull();
  });
  test("a card with no power at this table has no tip", () => {
    expect(playedTip([played("4")], advanced)).toBeNull();
    expect(playedTip([played("8")], standard)).toBeNull(); // Skip is Advanced only
    expect(playedTip([{ type: "PICKED_UP", seat: 1, count: 3 }], advanced)).toBeNull();
    expect(playedTip(undefined, advanced)).toBeNull();
  });
  test("a custom table is read by power: Burn on a 9 explains the 9, the 10 is plain", () => {
    const custom = buildRoomConfig({ preset: "basic", powers: { reset: "2", burn: "9" }, jokers: 0 });
    expect(playedTip([played("9"), burned], custom)).toEqual({ id: "card.burn", rank: "9" });
    expect(playedTip([played("10")], custom)).toBeNull();
  });
  test("only the first play of a batch counts", () => {
    expect(playedTip([played("5"), played("A")], advanced)?.id).toBe("card.mirror");
  });
});

describe("catalogue: Part 2", () => {
  test("card and tax tips are balloons you dismiss; card tips point at the pile, tax tips at your table cards", () => {
    for (const id of TIP_IDS) {
      if (id.startsWith("card.")) expect([TIPS[id].target, TIPS[id].end]).toEqual(["pile", "gotIt"]);
      if (id.startsWith("tax.")) expect([TIPS[id].target, TIPS[id].end]).toEqual(["myTable", "gotIt"]);
    }
  });
  test("priority: swap and turn tips come before card, card before tax, tax before controls", () => {
    const at = (id: string) => TIP_IDS.indexOf(id as (typeof TIP_IDS)[number]);
    expect(at("turn.multi")).toBeLessThan(at("card.reset"));
    expect(at("card.fourKind")).toBeLessThan(at("tax.winner"));
    expect(at("tax.shithead")).toBeLessThan(at("ctl.sortGroup"));
  });
  test("tipText puts the table's own rank in the text", () => {
    const t = tipText(TIPS["card.under"], "9");
    expect(t.line).toBe("9 says lower");
    expect(t.sub).toBe("Next player plays 9 or lower");
    expect(tipText(TIPS["card.joker"], null)).toBe(TIPS["card.joker"]);
  });
  test("window lines exist for the three pop-ups", () => {
    expect([...WINDOW_LINE_IDS].sort()).toEqual(["win.block", "win.joker", "win.nomination", "win.slap"]);
    for (const id of WINDOW_LINE_IDS) expect(WINDOW_LINES[id].length).toBeGreaterThan(0);
  });
});

const idle: TipSituation = {
  playing: true, swap: null, myTurn: false, handCount: 3, faceUpCount: 3, holeCount: 3, multiPlayable: false,
  nothingPlayable: false, othersPlaying: false, handTools: false, swipeable: false, canExtraDraw: false, played: null, interrupt: false, taxRole: null,
};
const at = (o: Partial<TipSituation>, seen: string[] = []) => nextTip({ ...idle, ...o }, new Set(seen));
const burnTip = { id: "card.burn", rank: "10" } as const;

describe("nextTip: Part 2", () => {
  test("a played power card shows its tip once, until seen", () => {
    expect(at({ played: burnTip })).toBe("card.burn");
    expect(at({ played: burnTip }, ["card.burn"])).toBeNull();
  });
  test("card tips wait while a pop-up or burn moment covers the pile", () => {
    expect(at({ played: burnTip, interrupt: true })).toBeNull();
  });
  test("your turn tips come first; a card tip beats a control tip", () => {
    expect(at({ played: burnTip, myTurn: true }, [])).toBe("turn.first");
    expect(at({ played: burnTip, othersPlaying: true, handTools: true })).toBe("card.burn");
  });
  test("the tax tips follow your role and nothing else", () => {
    expect(at({ taxRole: "winner" })).toBe("tax.winner");
    expect(at({ taxRole: "shithead" })).toBe("tax.shithead");
    expect(at({ taxRole: "winner" }, ["tax.winner"])).toBeNull();
    expect(at({ taxRole: null })).toBeNull();
  });
  test("resolveTip fills in the rank only for the tip that was played", () => {
    expect(resolveTip("card.burn", { played: burnTip }).line).toBe("10 burns the pile");
    expect(resolveTip("card.burn", { played: burnTip }).chip).toEqual({ text: "10", tone: "gold" });
    expect(resolveTip("card.joker", { played: { id: "card.joker", rank: null } }).chip).toEqual({ text: "JK", tone: "red" });
    expect(resolveTip("card.fourKind", { played: { id: "card.fourKind", rank: null } }).chip).toEqual({ text: "x4", tone: "teal" });
    expect(resolveTip("tax.winner", { played: burnTip })).toBe(TIPS["tax.winner"]);
  });
});

describe("tipSituation: Part 2 inputs", () => {
  const base = {
    seated: true, out: false, phase: "turn", isMyTurn: false, activeSeat: 1, mySeat: 0, lockedSwap: true,
    swapHandPicked: false, swapFaceUpPicked: false, swapsDone: 0, hand: [], faceUpCount: 3, holeCount: 3,
    playableCardIds: [], canPickUp: false, allowAnyCard: false, handTools: false,
  };
  test("reads the played tip from the last batch and the table's ruleset", () => {
    const s = tipSituation({ ...base, lastEvents: [played("Q")], config: advanced, interrupt: false });
    expect(s.played).toEqual({ id: "card.reverse", rank: "Q" });
    expect(s.interrupt).toBe(false);
  });
  test("tax role by seat in the stupidTax phase; none outside it or for a bystander", () => {
    const tax = { winnerSeat: 0, shitheadSeat: 2 };
    expect(tipSituation({ ...base, phase: "stupidTax", stupidTax: tax }).taxRole).toBe("winner");
    expect(tipSituation({ ...base, phase: "stupidTax", stupidTax: tax, mySeat: 2 }).taxRole).toBe("shithead");
    expect(tipSituation({ ...base, phase: "stupidTax", stupidTax: tax, mySeat: 1 }).taxRole).toBeNull();
    expect(tipSituation({ ...base, phase: "turn", stupidTax: tax }).taxRole).toBeNull();
    expect(tipSituation({ ...base, phase: "stupidTax", stupidTax: null }).taxRole).toBeNull();
  });
});

test("the Block copy is a window line in the joker pop-up (a tip cannot show over a pop-up that needs you)", () => {
  expect(WINDOW_LINES["win.block"]).toBe("Block it: burn the joker and keep your turn.");
});
