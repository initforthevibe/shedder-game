import { describe, expect, test } from "vitest";
import { TIPS, TIP_IDS } from "../catalogue";
import { nextTip, tipSituation, tipsBlocked, type TipSituation } from "../nextTip";

const idle: TipSituation = {
  playing: true,
  swap: null,
  myTurn: false,
  handCount: 3,
  faceUpCount: 3,
  holeCount: 3,
  multiPlayable: false,
  nothingPlayable: false,
  othersPlaying: false,
  handTools: false,
  swipeable: false,
  canExtraDraw: false,
  played: null,
  interrupt: false,
  taxRole: null,
};
const at = (o: Partial<TipSituation>, seen: string[] = []) => nextTip({ ...idle, ...o }, new Set(seen));
const swap = (o: Partial<NonNullable<TipSituation["swap"]>> = {}) => ({ handPicked: false, faceUpPicked: false, swapsDone: 0, ...o });

describe("catalogue", () => {
  test("every id has a tip with a line, and the turn and swap tips point at your table cards", () => {
    for (const id of TIP_IDS) {
      expect(TIPS[id].id).toBe(id);
      expect(TIPS[id].line.length).toBeGreaterThan(0);
      // Tips about your hand point at the hand; the others at your table cards.
      if (id.startsWith("swap.") || id.startsWith("turn.")) expect(["myTable", "hand"]).toContain(TIPS[id].target);
      if (id.startsWith("ctl.")) expect(TIPS[id].end).toBe("gotIt");
    }
  });
});

test("the hand tips point at the hand, the table-card tips at your table cards", () => {
  expect(["turn.first", "turn.multi", "turn.pickUp", "swap.pickHand"].map((id) => TIPS[id as keyof typeof TIPS].target)).toEqual(["hand", "hand", "hand", "hand"]);
  expect(["turn.faceUp", "turn.blind", "swap.start", "swap.pickFaceUp", "swap.done"].map((id) => TIPS[id as keyof typeof TIPS].target)).toEqual([
    "myTable", "myTable", "myTable", "myTable", "myTable",
  ]);
});

describe("nextTip: swap phase", () => {
  test("the four steps follow the picks and the first swap", () => {
    expect(at({ swap: swap() })).toBe("swap.start");
    expect(at({ swap: swap({ handPicked: true }) })).toBe("swap.pickFaceUp");
    expect(at({ swap: swap({ faceUpPicked: true }) })).toBe("swap.pickHand");
    expect(at({ swap: swap({ swapsDone: 1 }) })).toBe("swap.done");
  });
  test("a seen step does not come back; later steps still show", () => {
    expect(at({ swap: swap() }, ["swap.start"])).toBeNull();
    expect(at({ swap: swap({ handPicked: true }) }, ["swap.start"])).toBe("swap.pickFaceUp");
  });
  test("nothing once locked in (no swap part) or when not playing", () => {
    expect(at({ swap: null })).toBeNull();
    expect(at({ swap: swap(), playing: false })).toBeNull();
  });
});

describe("nextTip: your turn", () => {
  test("the first turn comes first", () => {
    expect(at({ myTurn: true, multiPlayable: true })).toBe("turn.first");
  });
  test("after the first turn: multi, pick-up, face-up, blind", () => {
    const seen = ["turn.first"];
    expect(at({ myTurn: true, multiPlayable: true }, seen)).toBe("turn.multi");
    expect(at({ myTurn: true, nothingPlayable: true }, seen)).toBe("turn.pickUp");
    expect(at({ myTurn: true, handCount: 0 }, seen)).toBe("turn.faceUp");
    expect(at({ myTurn: true, handCount: 0, faceUpCount: 0 }, seen)).toBe("turn.blind");
  });
  test("the first turn with an empty hand goes straight to the face-up or blind tip", () => {
    expect(at({ myTurn: true, handCount: 0 })).toBe("turn.faceUp");
    expect(at({ myTurn: true, handCount: 0, faceUpCount: 0 })).toBe("turn.blind");
  });
  test("a turn tip never shows when it is not your turn", () => {
    expect(at({ multiPlayable: true, nothingPlayable: true }, ["turn.first"])).toBeNull();
  });
});

describe("nextTip: swipe to play (phone layout, touch)", () => {
  test("the catalogue entry points at the hand and only 'Got it' (or a swipe play) ends it", () => {
    expect(TIPS["turn.swipe"].target).toBe("hand");
    expect(TIPS["turn.swipe"].end).toBe("gotIt");
    expect(TIPS["turn.swipe"].line).toBe("Swipe a card up to the pile to play it");
  });
  test("it comes after the first-turn tip, before the other turn tips", () => {
    expect(TIP_IDS.indexOf("turn.swipe")).toBe(TIP_IDS.indexOf("turn.first") + 1);
    expect(at({ myTurn: true, swipeable: true, multiPlayable: true }, ["turn.first"])).toBe("turn.swipe");
  });
  test("the first turn shows the first-turn tip, not the swipe tip", () => {
    expect(at({ myTurn: true, swipeable: true })).toBe("turn.first");
  });
  test("never without a swipeable hand (desktop layout, no touch, nothing playable, not your turn)", () => {
    expect(at({ myTurn: true, swipeable: false }, ["turn.first"])).toBeNull();
    expect(at({ swipeable: true })).toBeNull(); // needs turn.first seen
  });
  test("once seen it does not come back", () => {
    expect(at({ myTurn: true, swipeable: true, multiPlayable: true }, ["turn.first", "turn.swipe"])).toBe("turn.multi");
  });
});

describe("nextTip: controls, only while someone else plays", () => {
  test("sort/group while the Hand key shows (any hand of 2+); emote after your first turn; menu after the emote tip", () => {
    expect(at({ othersPlaying: true, handTools: true })).toBe("ctl.sortGroup");
    expect(at({ othersPlaying: true })).toBeNull();
    expect(at({ othersPlaying: true }, ["turn.first"])).toBe("ctl.emote");
    expect(at({ othersPlaying: true }, ["turn.first", "ctl.emote"])).toBe("ctl.menu");
    expect(at({ othersPlaying: true }, ["turn.first", "ctl.emote", "ctl.menu"])).toBeNull();
  });
  test("not on your own turn", () => {
    expect(at({ myTurn: true, handTools: true }, ["turn.first"])).toBeNull();
  });
});

describe("tipSituation", () => {
  const base = {
    seated: true,
    out: false,
    phase: "turn",
    isMyTurn: true,
    activeSeat: 0,
    mySeat: 0,
    lockedSwap: false,
    swapHandPicked: false,
    swapFaceUpPicked: false,
    swapsDone: 0,
    hand: [
      { id: "a", rank: "7" },
      { id: "b", rank: "7" },
      { id: "c", rank: "K" },
    ],
    faceUpCount: 3,
    holeCount: 3,
    playableCardIds: ["a", "b", "c"],
    canPickUp: true,
    allowAnyCard: false,
    handTools: false,
    swipeLayout: true,
  };
  test("two playable cards of one rank: multi", () => {
    expect(tipSituation(base).multiPlayable).toBe(true);
    expect(tipSituation({ ...base, playableCardIds: ["a", "c"] }).multiPlayable).toBe(false);
  });
  test("jokers never count as a playable pair", () => {
    const hand = [{ id: "j1", rank: "JOKER" }, { id: "j2", rank: "JOKER" }];
    expect(tipSituation({ ...base, hand, playableCardIds: ["j1", "j2"] }).multiPlayable).toBe(false);
  });
  test("nothing playable from the hand on a Beginner table: pick-up tip; never on Expert", () => {
    expect(tipSituation({ ...base, playableCardIds: [] }).nothingPlayable).toBe(true);
    expect(tipSituation({ ...base, playableCardIds: [], allowAnyCard: true }).nothingPlayable).toBe(false);
    expect(tipSituation({ ...base, playableCardIds: [], canPickUp: false }).nothingPlayable).toBe(false);
  });
  test("swipeable: your turn, phone layout on touch, a card in hand you can play", () => {
    expect(tipSituation(base).swipeable).toBe(true);
    expect(tipSituation({ ...base, swipeLayout: false }).swipeable).toBe(false);
    expect(tipSituation({ ...base, swipeLayout: undefined }).swipeable).toBe(false);
    expect(tipSituation({ ...base, isMyTurn: false }).swipeable).toBe(false);
    expect(tipSituation({ ...base, playableCardIds: [] }).swipeable).toBe(false);
    expect(tipSituation({ ...base, playableCardIds: [], allowAnyCard: true }).swipeable).toBe(true);
    expect(tipSituation({ ...base, hand: [], playableCardIds: ["f1"] }).swipeable).toBe(false);
  });
  test("a blind turn is never 'nothing playable'", () => {
    expect(tipSituation({ ...base, hand: [], faceUpCount: 0, playableCardIds: [] }).nothingPlayable).toBe(false);
  });
  test("the swap part only before you lock in", () => {
    expect(tipSituation({ ...base, phase: "swap", swapHandPicked: true }).swap).toEqual({ handPicked: true, faceUpPicked: false, swapsDone: 0 });
    expect(tipSituation({ ...base, phase: "swap", lockedSwap: true }).swap).toBeNull();
  });
  test("others playing: someone else's turn; out or watching: not playing", () => {
    expect(tipSituation({ ...base, isMyTurn: false, activeSeat: 2 }).othersPlaying).toBe(true);
    expect(tipSituation({ ...base, out: true }).playing).toBe(false);
    expect(tipSituation({ ...base, seated: false }).playing).toBe(false);
  });
});

describe("tipsBlocked", () => {
  test("a sheet, a pop-up that needs you, a showdown or game over hide tips", () => {
    const none = { sheetOpen: false, popupNeedsYou: false, showdown: false, gameOver: false };
    expect(tipsBlocked(none)).toBe(false);
    for (const k of Object.keys(none) as (keyof typeof none)[]) expect(tipsBlocked({ ...none, [k]: true })).toBe(true);
  });
});

describe("nextTip: power-ups (Task 9)", () => {
  test("power.draw is a Got-it tip at the hand, offered only on your turn with canExtraDraw", () => {
    expect(TIPS["power.draw"]).toMatchObject({ line: "Stuck? Draw a free card from the deck.", target: "hand", end: "gotIt" });
    const seen = ["turn.first"];
    expect(at({ myTurn: true, canExtraDraw: true }, seen)).toBe("power.draw");
    expect(at({ myTurn: true, canExtraDraw: false }, seen)).toBeNull();
    expect(at({ myTurn: false, canExtraDraw: true }, seen)).toBeNull();
    expect(at({ myTurn: true, canExtraDraw: true }, [...seen, "power.draw"])).toBeNull();
  });
  test("power.draw comes before the plain pick-up tip when both hold", () => {
    expect(at({ myTurn: true, canExtraDraw: true, nothingPlayable: true }, ["turn.first"])).toBe("power.draw");
    expect(at({ myTurn: true, canExtraDraw: true, nothingPlayable: true }, ["turn.first", "power.draw"])).toBe("turn.pickUp");
  });
  test("tipSituation passes canExtraDraw through", () => {
    const base = {
      seated: true, out: false, phase: "turn", isMyTurn: true, activeSeat: 0, mySeat: 0, lockedSwap: false,
      swapHandPicked: false, swapFaceUpPicked: false, swapsDone: 0, hand: [{ id: "a", rank: "4" }], faceUpCount: 3,
      holeCount: 3, playableCardIds: [], canPickUp: true, allowAnyCard: false, handTools: false,
    };
    expect(tipSituation({ ...base, canExtraDraw: true }).canExtraDraw).toBe(true);
    expect(tipSituation(base).canExtraDraw).toBe(false);
  });
});
