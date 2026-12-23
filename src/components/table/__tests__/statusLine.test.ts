import { describe, expect, test } from "vitest";
import { basicConfig, southAfricanConfig } from "@/engine";
import type { Card } from "@/engine/types";
import type { LegalActions } from "@/engine/legal";
import type { GameView } from "@/engine/view";
import { statusLine } from "../statusLine";

const names = ["You", "Frog", "Marnie", "Kit"];
const nameOf = (s: number) => names[s];
const c = (id: string, rank: Card["rank"], suit: Card["suit"] = "D"): Card => ({ id, rank, suit });

const legal = (over: Partial<LegalActions> = {}): LegalActions => ({
  playableCardIds: [], canPickUp: false, canBlindFlip: false, canSwap: false, canLockSwap: false,
  nominationTargets: [], counterJokerCardIds: [], canSlap: false, stealCardIds: [], counterEightCardIds: [],
  allowAnyCard: false, canStupidTax: false, canBlockJoker: false, canExtraDraw: false, ...over,
});

function makeView(over: Record<string, unknown> = {}, out: number[] = []): GameView {
  return {
    youSeat: 0,
    seats: names.map((_, i) => ({ playerId: `p${i}`, out: out.includes(i), lockedSwap: false })),
    pile: [],
    phase: "turn",
    activeSeat: 0,
    finishedOrder: [],
    interrupt: null,
    mustAnswerNomination: false,
    stupidTax: null,
    config: basicConfig(1),
    ...over,
  } as unknown as GameView;
}
const line = (view: GameView, l: LegalActions | null = legal(), swapPending: string[] = [], mySeat: number | null = 0) =>
  statusLine({ view, mySeat, nameOf, legal: l, swapPending });

describe("swap", () => {
  test("not done yet", () => expect(line(makeView({ phase: "swap", activeSeat: -1 }))).toBe("Swap cards, then press Done"));
  test("done, others pending", () => {
    const v = makeView({ phase: "swap", activeSeat: -1 });
    v.seats[0].lockedSwap = true;
    expect(line(v, legal(), ["Marnie", "Frog"])).toBe("Waiting for Marnie, Frog");
  });
});

describe("turn", () => {
  test("your turn, beat the top card", () =>
    expect(line(makeView({ pile: [c("a", "8", "D")] }))).toBe("Your turn. Beat the 8♦"));
  test("empty pile", () => expect(line(makeView())).toBe("Your turn. Play anything"));
  test("a 2 on top means anything", () =>
    expect(line(makeView({ pile: [c("a", "2")] }))).toBe("Your turn. Play anything"));
  test("transparent 5 reads through to the card below (effectiveTop)", () =>
    expect(line(makeView({ pile: [c("a", "9", "C"), c("b", "5", "H")] }))).toBe("Your turn. Beat the 9♣"));
  test("7 sends the next player low", () =>
    expect(line(makeView({ pile: [c("a", "7", "S")], config: southAfricanConfig(1) }))).toBe("Your turn. Play a 7 or lower"));
  test("allowAnyCard never names the pile", () =>
    expect(line(makeView({ pile: [c("a", "8")] }), legal({ allowAnyCard: true }))).toBe("Your turn."));
  test("blind flip", () =>
    expect(line(makeView(), legal({ canBlindFlip: true }))).toBe("Your turn. Flip a face-down card"));
  // Advanced, with the mirror power and the jokers on or off.
  const cfg = (o: { mirror5: boolean; joker: boolean }) => {
    const base = southAfricanConfig(1);
    return { ...base, powers: { ...base.powers, mirror: o.mirror5 ? "5" : undefined }, jokers: o.joker ? 2 : 0 } as typeof base;
  };
  test("must answer the ace names the ranks that answer under the config", () => {
    const v = (o: { mirror5: boolean; joker: boolean }) => makeView({ mustAnswerNomination: true, config: cfg(o) });
    expect(line(v({ mirror5: true, joker: true }))).toBe("Answer the ace: 2, 5, A or Joker, or pick up");
    expect(line(v({ mirror5: true, joker: false }))).toBe("Answer the ace: 2, 5 or A, or pick up");
    expect(line(v({ mirror5: false, joker: true }))).toBe("Answer the ace: 2, A or Joker, or pick up");
    expect(line(v({ mirror5: false, joker: false }))).toBe("Answer the ace: 2 or A, or pick up");
  });
  test("must answer the ace never names ranks when legality is hidden", () =>
    expect(line(makeView({ mustAnswerNomination: true, config: cfg({ mirror5: true, joker: true }) }), legal({ allowAnyCard: true }))).toBe(
      "Answer the ace, or pick up",
    ));
  test("nothing playable: pick up the pile", () =>
    expect(line(makeView({ pile: [c("a", "8")] }), legal({ canPickUp: true }))).toBe("Nothing to play. Pick up the pile"));
  test("nothing playable line is not shown with hidden legality", () =>
    expect(line(makeView({ pile: [c("a", "8")] }), legal({ canPickUp: true, allowAnyCard: true }))).toBe("Your turn."));
  test("nothing playable line needs a pick up and no playable card", () => {
    expect(line(makeView({ pile: [c("a", "8")] }), legal({ canPickUp: true, playableCardIds: ["x"] }))).toBe("Your turn. Beat the 8♦");
    expect(line(makeView({ pile: [c("a", "8")] }), legal({ canPickUp: false }))).toBe("Your turn. Beat the 8♦");
  });
  test("blind flip wins over pick up", () =>
    expect(line(makeView(), legal({ canBlindFlip: true, canPickUp: true }))).toBe("Your turn. Flip a face-down card"));
  test("someone else's turn", () => expect(line(makeView({ activeSeat: 1 }))).toBe("Frog is playing…"));
  test("spectator", () => expect(line(makeView({ activeSeat: 2 }), null, [], null)).toBe("Marnie is playing…"));
  test("you are out", () =>
    expect(line(makeView({ activeSeat: 1, finishedOrder: ["p3", "p0"] }, [0, 3]))).toBe("You're out · 2nd. Watching the rest."));
  test("you are out: place comes from my index, not the array length", () =>
    expect(line(makeView({ activeSeat: 1, finishedOrder: ["p0", "p2", "p3"] }, [0, 2, 3]))).toBe("You're out · 1st. Watching the rest."));
});

describe("interrupts and end", () => {
  test("slap", () => expect(line(makeView({ phase: "slapWindow" }), legal({ canSlap: true }))).toBe("Slap the pile!"));
  test("slap window when I cannot slap", () => expect(line(makeView({ phase: "slapWindow" }))).toBe("Slap window"));
  test("joker stand-off, I can counter", () =>
    expect(line(makeView({ phase: "jokerStandoff" }), legal({ counterJokerCardIds: ["j"] }))).toBe("Joker stand-off: play a Joker to counter"));
  test("joker stand-off, I cannot counter", () => expect(line(makeView({ phase: "jokerStandoff" }))).toBe("Joker stand-off"));
  test("ace nomination by someone else", () =>
    expect(line(makeView({ phase: "aceNomination", interrupt: { kind: "nomination", deadline: 0, nominator: 2 } }))).toBe(
      "Marnie is choosing who answers the ace",
    ));
  test("ace nomination by you", () =>
    expect(line(makeView({ phase: "aceNomination", interrupt: { kind: "nomination", deadline: 0, nominator: 0 } }))).toBe(
      "Choose who answers the ace",
    ));
  test("stupid tax, you collect it", () =>
    expect(line(makeView({ phase: "stupidTax", stupidTax: { winnerSeat: 0, shitheadSeat: 3 } }))).toBe(
      "Take one of Kit's cards, give one of yours",
    ));
  test("stupid tax, you pay it", () =>
    expect(line(makeView({ phase: "stupidTax", stupidTax: { winnerSeat: 1, shitheadSeat: 0 } }))).toBe(
      "Frog is taking one of your cards",
    ));
  test("stupid tax, you watch", () =>
    expect(line(makeView({ phase: "stupidTax", stupidTax: { winnerSeat: 1, shitheadSeat: 3 } }))).toBe(
      "Frog is collecting the stupid tax",
    ));
  test("stupid tax, spectator", () =>
    expect(line(makeView({ phase: "stupidTax", stupidTax: { winnerSeat: 1, shitheadSeat: 3 } }), null, [], null)).toBe(
      "Frog is collecting the stupid tax",
    ));
  test("finished", () => expect(line(makeView({ phase: "finished" }))).toBe("Game over"));
});
