/**
 * The first-time tips (spec: docs/superpowers/specs/2026-11-15-first-time-tips-design.md, Parts 1 and 2).
 * Pure data: what each tip says, where its balloon sits and how it ends. Which tip shows when is
 * `nextTip` (nextTip.ts); what a device has seen is the tips store (tipsPref.ts).
 */

export const TIP_IDS = [
  "swap.start",
  "swap.pickFaceUp",
  "swap.pickHand",
  "swap.done",
  "turn.first",
  "turn.swipe",
  "turn.blind",
  "turn.faceUp",
  // Journey power-up: shown before the plain pick-up tip, since Draw is the better answer when you hold one.
  "power.draw",
  "turn.pickUp",
  "turn.multi",
  // Part 2, in priority order after the turn tips: a card with a power was played, the stupid tax.
  "card.reset",
  "card.mirror",
  "card.under",
  "card.burn",
  "card.skip",
  "card.reverse",
  "card.nominate",
  "card.joker",
  "card.fourKind",
  "tax.winner",
  "tax.shithead",
  "ctl.sortGroup",
  "ctl.emote",
  "ctl.menu",
] as const;
export type TipId = (typeof TIP_IDS)[number];

/**
 * What a tip points at: the element carries `data-tip-target="<name>"`. `myTable`: your table
 * cards (face-up, or face-down once those are gone) at the bottom of the felt. `hand`: your hand
 * row; the balloon sits above the controls area (`data-tip-dock`), tail down towards the hand, so
 * Pick up and Play stay free (falls back to `myTable` with no hand). `pile`: the pile in the middle
 * of the felt (the card tips). The others are controls.
 */
export type TipTarget = "myTable" | "hand" | "handTools" | "emote" | "menu" | "pile";

/**
 * How a tip ends besides "Got it". `step`: once shown, it counts as seen as soon as it is no
 * longer the current tip (you did the thing: swapped, played, picked up, your turn ended).
 * `gotIt`: only "Got it" ends it; it hides while its moment is over and comes back next time.
 */
export type TipEnd = "step" | "gotIt";

export interface Tip {
  id: TipId;
  line: string;
  sub?: string;
  /** The small badge in a banner: the rank that carries the power, "JK" for a Joker, "x4" for four of a kind. */
  chip?: { text: string; tone: "gold" | "red" | "teal" };
  /** The balloon sits next to this, tail pointing at it (above it, or below a control near the top). */
  target: TipTarget;
  end: TipEnd;
}

export const TIPS: Record<TipId, Tip> = {
  "swap.start": {
    id: "swap.start",
    line: "Tap a card in your hand, then a face-up card, to swap them",
    sub: "Tip: put your best cards face-up: high cards, 2s and 10s",
    target: "myTable",
    end: "step",
  },
  "swap.pickFaceUp": { id: "swap.pickFaceUp", line: "Now tap a face-up card to swap it in", target: "myTable", end: "step" },
  "swap.pickHand": { id: "swap.pickHand", line: "Now tap a card in your hand to swap it out", target: "hand", end: "step" },
  "swap.done": {
    id: "swap.done",
    line: "Happy with your table? Tap Done swapping",
    sub: "Or keep swapping, nothing counts until Done",
    target: "myTable",
    end: "step",
  },
  "turn.first": {
    id: "turn.first",
    line: "Your turn! Play a card the same or higher than the pile",
    sub: "Tap it in your hand, then Play",
    target: "hand",
    end: "step",
  },
  // Touch devices on the phone layout only (the next turn after turn.first). Seen once you play by swipe, or "Got it".
  "turn.swipe": {
    id: "turn.swipe",
    line: "Swipe a card up to the pile to play it",
    sub: "Or tap it, then Play",
    target: "hand",
    end: "gotIt",
  },
  "turn.blind": {
    id: "turn.blind",
    line: "Only blind cards left. Tap one and pray",
    sub: "If it can't go on the pile, you pick the pile up",
    target: "myTable",
    end: "step",
  },
  "turn.faceUp": {
    id: "turn.faceUp",
    line: "Hand's empty: play your face-up cards now",
    sub: "Tap one on the table, then Play",
    target: "myTable",
    end: "step",
  },
  "power.draw": {
    id: "power.draw",
    line: "Stuck? Draw a free card from the deck.",
    target: "hand",
    end: "gotIt",
  },
  "turn.pickUp": {
    id: "turn.pickUp",
    line: "Can't beat it? Pick up the pile",
    sub: "It's all yours now. Get rid of it fast",
    target: "hand",
    end: "step",
  },
  "turn.multi": {
    id: "turn.multi",
    line: "Same rank? Tap them all and play them together",
    target: "hand",
    end: "step",
  },
  // Card tips: shown the first time a card with a power is played by anyone, after the play has
  // landed (the event batch). `{rank}` is the rank that carries the power at this table, filled in
  // by `tipText`; ids follow the power, not the rank, so custom rulesets get the right card.
  "card.reset": {
    id: "card.reset",
    line: "{rank} is a reset",
    sub: "Plays on anything; next may too",
    target: "pile",
    end: "gotIt",
  },
  "card.mirror": {
    id: "card.mirror",
    line: "{rank} is a mirror",
    sub: "It copies the card beneath it",
    target: "pile",
    end: "gotIt",
  },
  "card.under": {
    id: "card.under",
    line: "{rank} says lower",
    sub: "Next player plays {rank} or lower",
    target: "pile",
    end: "gotIt",
  },
  "card.burn": {
    id: "card.burn",
    line: "{rank} burns the pile",
    sub: "Out of the game. Go again",
    target: "pile",
    end: "gotIt",
  },
  "card.skip": {
    id: "card.skip",
    line: "{rank} skips a player",
    sub: "One skipped per {rank} played",
    target: "pile",
    end: "gotIt",
  },
  "card.reverse": {
    id: "card.reverse",
    line: "{rank} reverses play",
    sub: "The direction of play flips",
    target: "pile",
    end: "gotIt",
  },
  "card.nominate": {
    id: "card.nominate",
    line: "{rank} points at a victim",
    sub: "Answer it, or eat the pile",
    target: "pile",
    end: "gotIt",
  },
  "card.joker": {
    id: "card.joker",
    line: "Joker: the pile gets eaten",
    sub: "Unless someone counters with a Joker",
    target: "pile",
    end: "gotIt",
  },
  "card.fourKind": {
    id: "card.fourKind",
    line: "Four of a kind burns",
    sub: "At once or stacked. Go again",
    target: "pile",
    end: "gotIt",
  },
  // The stupid tax, by your role in it (the winner of last round collects, the shithead pays).
  "tax.winner": {
    id: "tax.winner",
    line: "You won last round, so you collect the tax",
    sub: "Take one of the shithead's table cards, then give one of yours back",
    target: "myTable",
    end: "gotIt",
  },
  "tax.shithead": {
    id: "tax.shithead",
    line: "You were the shithead, so you pay the tax",
    sub: "The winner takes one of your table cards and gives you one back",
    target: "myTable",
    end: "gotIt",
  },
  "ctl.sortGroup": {
    id: "ctl.sortGroup",
    line: "Tap here to sort your hand or stack cards of one rank",
    target: "handTools",
    end: "gotIt",
  },
  "ctl.emote": {
    id: "ctl.emote",
    line: "Tap here to react at the table",
    target: "emote",
    end: "gotIt",
  },
  "ctl.menu": {
    id: "ctl.menu",
    line: "Rules, sound and tips live in the menu",
    target: "menu",
    end: "gotIt",
  },
};

/** A tip's text with the table's own rank in it (`{rank}`: the rank that carries the power). */
export function tipText(tip: Tip, rank: string | null): Tip {
  if (rank === null) return tip;
  const fill = (t: string) => t.replaceAll("{rank}", rank);
  return { ...tip, line: fill(tip.line), ...(tip.sub ? { sub: fill(tip.sub) } : {}) };
}

/**
 * One-line hints inside the pop-ups of the timed windows, shown the first time a device sees
 * that window (`useWindowLine`). The steal and counter-eight windows are pills in the action bar
 * with no room for a line, so they have none.
 */
export const WINDOW_LINE_IDS = ["win.slap", "win.joker", "win.nomination", "win.block"] as const;
export type WindowLineId = (typeof WINDOW_LINE_IDS)[number];

export const WINDOW_LINES: Record<WindowLineId, string> = {
  "win.slap": "Hit Slap first. The slowest slapper draws a penalty card",
  "win.joker": "A Joker was thrown. Counter it with your own Joker, or the one it points at eats the pile",
  "win.nomination": "The nominated player must answer the card, or eat the pile",
  // Instead of win.joker for a player who holds a Joker Blocker (a tip balloon cannot show over this pop-up).
  "win.block": "Block it: burn the joker and keep your turn.",
};
