import type { GameEvent, RuleConfig } from "@/engine";
import { TIP_IDS, TIPS, tipText, type Tip, type TipId } from "./catalogue";
import { playedTip, type PlayedTip } from "./cardTips";

/**
 * What the table looks like from your seat, as far as the tips care. Built by `tipSituation`
 * from the view and the legal actions, so `nextTip` stays a small pure function.
 */
export interface TipSituation {
  /** Seated and still in (not out, not watching). */
  playing: boolean;
  /** Your part of the swap phase (null outside it, or once you locked in). */
  swap: { handPicked: boolean; faceUpPicked: boolean; swapsDone: number } | null;
  /** Your turn in the plain turn phase. */
  myTurn: boolean;
  handCount: number;
  faceUpCount: number;
  holeCount: number;
  /** Your hand holds two or more playable cards of one rank (jokers never count). */
  multiPlayable: boolean;
  /** Beginner table, your turn, nothing you can play: only a pick-up. False on Expert tables. */
  nothingPlayable: boolean;
  /** Someone else is playing a turn (no time pressure on you). */
  othersPlaying: boolean;
  /** The Hand key (sort and group) is showing (2+ cards in hand). */
  handTools: boolean;
  /** Your turn on the phone layout on a touch device, with a card in hand you can swipe to the pile. */
  swipeable: boolean;
  /** Your turn and you can spend an Extra Draw (journey power-up; implies nothing playable). */
  canExtraDraw: boolean;
  /** The card tip the latest event batch calls for (a card with a power was played), or null. */
  played: PlayedTip | null;
  /** A pop-up window (slap, joker, nomination), a burn moment or a sticker is in the message lane: card tips wait. */
  interrupt: boolean;
  /** Your part in this game's stupid tax (the starting phase), or null. */
  taxRole: "winner" | "shithead" | null;
}

/** When a tip's moment holds, regardless of what has been seen. */
function holds(id: TipId, s: TipSituation, seen: ReadonlySet<string>): boolean {
  const sw = s.swap;
  switch (id) {
    case "swap.start":
      return sw !== null && !sw.handPicked && !sw.faceUpPicked && sw.swapsDone === 0;
    case "swap.pickFaceUp":
      return sw !== null && sw.handPicked && !sw.faceUpPicked;
    case "swap.pickHand":
      return sw !== null && sw.faceUpPicked && !sw.handPicked;
    case "swap.done":
      return sw !== null && !sw.handPicked && !sw.faceUpPicked && sw.swapsDone > 0;
    case "turn.first":
      return s.myTurn && s.handCount > 0;
    case "turn.swipe":
      return s.swipeable && seen.has("turn.first");
    case "turn.blind":
      return s.myTurn && s.handCount === 0 && s.faceUpCount === 0 && s.holeCount > 0;
    case "turn.faceUp":
      return s.myTurn && s.handCount === 0 && s.faceUpCount > 0;
    case "power.draw":
      return s.myTurn && s.canExtraDraw;
    case "turn.pickUp":
      return s.myTurn && s.nothingPlayable;
    case "turn.multi":
      return s.myTurn && s.multiPlayable;
    case "card.reset":
    case "card.mirror":
    case "card.under":
    case "card.burn":
    case "card.skip":
    case "card.reverse":
    case "card.nominate":
    case "card.joker":
    case "card.fourKind":
      return !s.interrupt && s.played?.id === id;
    case "tax.winner":
      return s.taxRole === "winner";
    case "tax.shithead":
      return s.taxRole === "shithead";
    case "ctl.sortGroup":
      return s.othersPlaying && s.handTools;
    case "ctl.emote":
      return s.othersPlaying && seen.has("turn.first");
    case "ctl.menu":
      return s.othersPlaying && seen.has("ctl.emote");
  }
}

/**
 * The one tip to show now, or null: the first unseen tip, in `TIP_IDS` order (swap > turn >
 * card > tax > controls), whose moment holds. Whether it may show right now (no sheet, pop-up, showdown or
 * game over in the way) is the caller's check; hiding a tip never marks it seen.
 */
export function nextTip(s: TipSituation, seen: ReadonlySet<string>): TipId | null {
  if (!s.playing) return null;
  for (const id of TIP_IDS) {
    if (!seen.has(id) && holds(id, s, seen)) return id;
  }
  return null;
}

type CardLike = { id: string; rank: string };

/** Builds the situation from what the table already knows (pure, tested). */
export function tipSituation(i: {
  seated: boolean;
  out: boolean;
  phase: string;
  isMyTurn: boolean;
  activeSeat: number | null;
  mySeat: number | null;
  lockedSwap: boolean;
  swapHandPicked: boolean;
  swapFaceUpPicked: boolean;
  swapsDone: number;
  hand: readonly CardLike[];
  faceUpCount: number;
  holeCount: number;
  playableCardIds: readonly string[];
  canPickUp: boolean;
  allowAnyCard: boolean;
  /** `legal.canExtraDraw` (journey power-up). */
  canExtraDraw?: boolean;
  handTools: boolean;
  /** The phone layout on a touch device (swipe to play is on). */
  swipeLayout?: boolean;
  /** The latest delivered event batch and the table's ruleset (the card tips). */
  lastEvents?: readonly GameEvent[];
  config?: RuleConfig;
  interrupt?: boolean;
  /** Seats of the stupid tax this game starts with, or null. */
  stupidTax?: { winnerSeat: number; shitheadSeat: number } | null;
}): TipSituation {
  const playing = i.seated && !i.out;
  const myTurn = playing && i.phase === "turn" && i.isMyTurn;
  const playable = new Set(i.playableCardIds);
  const counts = new Map<string, number>();
  for (const c of i.hand) {
    if (c.rank === "JOKER" || !playable.has(c.id)) continue;
    counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);
  }
  const multiPlayable = [...counts.values()].some((n) => n >= 2);
  // The cards you play from now: your hand, else your face-up cards (face-down flips are not
  // "playable" ids, so a blind turn never reads as "nothing playable").
  const zoneHasPlayable = i.hand.length > 0 ? i.hand.some((c) => playable.has(c.id)) : i.playableCardIds.length > 0;
  const nothingPlayable =
    myTurn && !i.allowAnyCard && i.canPickUp && (i.hand.length > 0 || i.faceUpCount > 0) && !zoneHasPlayable;
  return {
    playing,
    swap:
      playing && i.phase === "swap" && !i.lockedSwap
        ? { handPicked: i.swapHandPicked, faceUpPicked: i.swapFaceUpPicked, swapsDone: i.swapsDone }
        : null,
    myTurn,
    handCount: i.hand.length,
    faceUpCount: i.faceUpCount,
    holeCount: i.holeCount,
    multiPlayable: myTurn && multiPlayable,
    nothingPlayable,
    othersPlaying: playing && i.phase === "turn" && i.activeSeat !== null && i.activeSeat !== i.mySeat,
    handTools: i.handTools,
    played: playedTip(i.lastEvents, i.config),
    interrupt: i.interrupt === true,
    taxRole:
      playing && i.phase === "stupidTax" && i.stupidTax && i.mySeat !== null
        ? i.stupidTax.winnerSeat === i.mySeat
          ? "winner"
          : i.stupidTax.shitheadSeat === i.mySeat
            ? "shithead"
            : null
        : null,
    canExtraDraw: myTurn && i.canExtraDraw === true,
    swipeable: myTurn && i.swipeLayout === true && i.hand.length > 0 && (i.allowAnyCard || i.hand.some((c) => playable.has(c.id))),
  };
}

/** Whether a tip may show now: never over a sheet, a pop-up that needs you, a showdown or game over. */
export function tipsBlocked(b: { sheetOpen: boolean; popupNeedsYou: boolean; showdown: boolean; gameOver: boolean }): boolean {
  return b.sheetOpen || b.popupNeedsYou || b.showdown || b.gameOver;
}

/** The tip to put on screen for an id: its catalogue entry with this table's rank in the text. */
export function resolveTip(id: TipId, s: Pick<TipSituation, "played">): Tip {
  const rank = s.played?.id === id ? s.played.rank : null;
  const tip = tipText(TIPS[id], rank);
  if (!id.startsWith("card.")) return tip;
  // A card tip's banner badge: the rank, "JK" for a Joker, "x4" for four of a kind.
  if (id === "card.joker") return { ...tip, chip: { text: "JK", tone: "red" } };
  if (id === "card.fourKind") return { ...tip, chip: { text: "x4", tone: "teal" } };
  return rank ? { ...tip, chip: { text: rank, tone: "gold" } } : tip;
}
