import { describe, expect, it } from "vitest";
import type { Card, GameEvent, Rank } from "@/engine/types";
import { standardConfig } from "@/engine/types";
import type { GameView, SeatView } from "@/engine/view";
import {
  BURN_AWAY_AT_MS,
  BURN_AWAY_MS,
  BURN_MOMENT_MS,
  burnMoment,
  burnPhaseAt,
  burnTagText,
  burnWhoText,
  preBurnView,
  stealRoleOf,
} from "../moments/burnMoment";

let n = 0;
const card = (rank: Rank, suit: Card["suit"] = "S"): Card => ({ id: `c${++n}`, rank, suit }) as Card;

function seat(over: Partial<SeatView> = {}): SeatView {
  return { playerId: "p", handCount: 3, hand: null, faceUp: [], holeCount: 3, lockedSwap: false, out: false, ...over };
}

function view(over: Partial<GameView> = {}): GameView {
  return {
    youSeat: 0,
    seats: [seat(), seat(), seat(), seat()],
    drawCount: 10,
    pile: [],
    burnedCount: 0,
    direction: 1,
    activeSeat: 0,
    phase: "turn",
    finishedOrder: [],
    version: 1,
    interrupt: null,
    mustAnswerNomination: false,
    turnDeadline: 0,
    config: standardConfig(),
    steal: null,
    stupidTax: null,
    ...over,
  } as GameView;
}

describe("burnMoment", () => {
  it("is null without a PILE_BURNED, without a view before, and for jokers (silent)", () => {
    const j = card("JOKER");
    expect(burnMoment([{ type: "PLAYED", seat: 0, cards: [j] }], view())).toBeNull();
    expect(burnMoment([{ type: "PILE_BURNED", bySeat: 0 }], null)).toBeNull();
    expect(burnMoment([{ type: "PILE_BURNED", bySeat: 0 }], undefined)).toBeNull();
  });

  it("a ten in turn is a power burn on the rank that carries the power", () => {
    const ten = card("10");
    const events: GameEvent[] = [{ type: "PLAYED", seat: 0, cards: [ten] }, { type: "PILE_BURNED", bySeat: 0 }];
    const m = burnMoment(events, view({ pile: [card("4")] }));
    expect(m).toEqual({ cause: "power", burnerSeat: 0, stolenFromSeat: null, rank: "10", highlightedCardIds: [ten.id] });
    expect(burnTagText(m!)).toBe("10 burns");
  });

  it("names the rank that carries the burn power on a custom table, never a fixed one", () => {
    const king = card("K");
    const config = { ...standardConfig(), powers: { reset: "2", mirror: "5", under: "7", burn: "K" } } as GameView["config"];
    const m = burnMoment([{ type: "PLAYED", seat: 0, cards: [king] }, { type: "PILE_BURNED", bySeat: 0 }], view({ config }));
    expect(m?.rank).toBe("K");
    expect(burnTagText(m!)).toBe("K burns");
  });

  it("four of a kind in turn highlights the top four and says so", () => {
    const pile = [card("9"), card("6"), card("6"), card("6")];
    const sixth = card("6", "H");
    const m = burnMoment([{ type: "PLAYED", seat: 0, cards: [sixth] }, { type: "PILE_BURNED", bySeat: 0 }], view({ pile }));
    expect(m?.cause).toBe("fourKind");
    expect(m?.highlightedCardIds).toEqual([pile[1].id, pile[2].id, pile[3].id, sixth.id]);
    expect(burnTagText(m!)).toBe("Four of a kind");
  });

  it("a four of a kind of the burn rank is still a four of a kind (the engine checks it first)", () => {
    const tens = [card("10"), card("10"), card("10")];
    const m = burnMoment([{ type: "PLAYED", seat: 0, cards: [card("10")] }, { type: "PILE_BURNED", bySeat: 0 }], view({ pile: tens }));
    expect(m?.cause).toBe("fourKind");
  });

  it("a burner who was not the active seat is a steal, from the seat whose turn it was", () => {
    const pile = [card("8"), card("8")];
    const played = [card("8", "H"), card("8", "D")];
    const events: GameEvent[] = [
      { type: "PLAYED", seat: 2, cards: played },
      { type: "TURN_STOLEN", seat: 2, rank: "8" },
      { type: "PILE_BURNED", bySeat: 2 },
    ];
    const m = burnMoment(events, view({ pile, activeSeat: 1 }));
    expect(m).toMatchObject({ cause: "steal", burnerSeat: 2, stolenFromSeat: 1, rank: "8" });
    expect(m?.highlightedCardIds).toHaveLength(4);
    expect(burnTagText(m!)).toBe("Steal!");
    expect(stealRoleOf(m, 2)).toBe("stealer");
    expect(stealRoleOf(m, 1)).toBe("victim");
    expect(stealRoleOf(m, 0)).toBeUndefined();
  });

  it("a burn in turn has no steal roles", () => {
    const m = burnMoment([{ type: "PLAYED", seat: 0, cards: [card("10")] }, { type: "PILE_BURNED", bySeat: 0 }], view());
    expect(stealRoleOf(m, 0)).toBeUndefined();
  });

  it("starts no moment for a blind flip or for a burn that opens a slap window", () => {
    const blind: GameEvent[] = [{ type: "PLAYED", seat: 0, cards: [card("10")], blind: true }, { type: "PILE_BURNED", bySeat: 0 }];
    expect(burnMoment(blind, view())).toBeNull();
    const slap: GameEvent[] = [
      { type: "PLAYED", seat: 0, cards: [card("10")] },
      { type: "PILE_BURNED", bySeat: 0 },
      { type: "SLAP_WINDOW_OPENED", deadline: 1 },
    ];
    expect(burnMoment(slap, view())).toBeNull();
  });

  it("a joker counter's four-jokers burn is no steal", () => {
    const pile = [card("JOKER"), card("JOKER"), card("JOKER")];
    const events: GameEvent[] = [{ type: "JOKER_COUNTERED", bySeat: 1 }, { type: "PILE_BURNED", bySeat: 1 }];
    const m = burnMoment(events, view({ pile, activeSeat: 0 }));
    expect(m?.cause).not.toBe("steal");
  });
});

describe("burnWhoText", () => {
  it("uses you phrasing", () => {
    expect(burnWhoText({ cause: "steal" }, "you")).toBe("You stole the turn");
    expect(burnWhoText({ cause: "steal" }, "Mara")).toBe("Mara stole the turn");
    expect(burnWhoText({ cause: "power" }, "you")).toBe("You burned the pile");
    expect(burnWhoText({ cause: "fourKind" }, "Mara")).toBe("Mara burned the pile");
  });
});

describe("burnPhaseAt", () => {
  it("highlights, then burns away over the last BURN_AWAY_MS, then ends", () => {
    expect(BURN_MOMENT_MS).toBe(2500);
    expect(BURN_AWAY_MS).toBe(600);
    expect(BURN_AWAY_AT_MS).toBe(1900);
    expect(burnPhaseAt(0)).toBe("highlight");
    expect(burnPhaseAt(1899)).toBe("highlight");
    expect(burnPhaseAt(1900)).toBe("burning");
    expect(burnPhaseAt(2499)).toBe("burning");
    expect(burnPhaseAt(2500)).toBeNull();
    expect(burnPhaseAt(-1)).toBeNull();
  });
});

describe("preBurnView", () => {
  it("puts the played cards on the pile and takes them out of the burner's hand, keeping the old turn", () => {
    const a = card("10");
    const b = card("3");
    const before = view({
      pile: [card("4")],
      activeSeat: 1,
      seats: [seat({ hand: [a, b], handCount: 2 }), seat(), seat(), seat()],
    });
    const out = preBurnView(before, [{ type: "PLAYED", seat: 0, cards: [a] }, { type: "PILE_BURNED", bySeat: 0 }], 0);
    expect(out.pile.map((c) => c.id)).toEqual([before.pile[0].id, a.id]);
    expect(out.seats[0].hand).toEqual([b]);
    expect(out.seats[0].handCount).toBe(1);
    expect(out.activeSeat).toBe(1);
    expect(before.pile).toHaveLength(1); // input untouched
    expect(before.seats[0].hand).toHaveLength(2);
  });

  it("counts an opponent's played cards off their hand count, or their face-up cards", () => {
    const up = card("8");
    const before = view({ seats: [seat(), seat({ handCount: 4, faceUp: [up] }), seat(), seat()] });
    const fromFaceUp = preBurnView(before, [{ type: "PLAYED", seat: 1, cards: [up] }], 1);
    expect(fromFaceUp.seats[1].faceUp).toEqual([]);
    expect(fromFaceUp.seats[1].handCount).toBe(4);
    const hidden = card("8", "H");
    const fromHand = preBurnView(before, [{ type: "PLAYED", seat: 1, cards: [hidden] }], 1);
    expect(fromHand.seats[1].handCount).toBe(3);
  });
});
