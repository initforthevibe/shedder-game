import type { Card, GameEvent, Rank } from "@/engine/types";
import type { GameView, SeatView } from "@/engine/view";
import { rankOf } from "@/engine/powers";

/**
 * The burn moment (DEV-556, spec docs/superpowers/specs/2026-11-17-burn-and-steal-moments-design.md):
 * a held beat on every burn that comes from a play. The table draws the pile as it was just before
 * it burned, the cards that caused the burn are ringed in gold, a tag names the cause, and over
 * the last BURN_AWAY_MS the pile burns away. Pure: no React, no Supabase.
 */

/** How long the table holds the pre-burn picture, and how much of that is the burn-away at the end. */
export const BURN_MOMENT_MS = 2500;
export const BURN_AWAY_MS = 600;

/** `highlight`: the causing cards are ringed and pulse; `burning`: the pile burns away. */
export type BurnPhase = "highlight" | "burning";

/** The phase `elapsedMs` after the moment started; null once it is over. */
export function burnPhaseAt(elapsedMs: number): BurnPhase | null {
  if (elapsedMs < 0 || elapsedMs >= BURN_MOMENT_MS) return null;
  return elapsedMs >= BURN_MOMENT_MS - BURN_AWAY_MS ? "burning" : "highlight";
}

/** When (ms after the start) the burn-away begins. */
export const BURN_AWAY_AT_MS = BURN_MOMENT_MS - BURN_AWAY_MS;

/**
 * - `steal`: the burner was not the active seat (a four of a kind played out of turn): "Steal!"
 * - `fourKind`: four of the same rank in a row on top, played in turn
 * - `power`: the rank that carries the burn power
 */
export type BurnCause = "steal" | "fourKind" | "power";

export interface BurnMoment {
  cause: BurnCause;
  burnerSeat: number;
  /** The seat whose turn was taken (a steal only). */
  stolenFromSeat: number | null;
  /** The rank on the tag: the four's rank, or the burn power's rank; null when the table has no burn rank. */
  rank: Rank | null;
  /** Card ids on the pile to ring: the four on top, or the cards played for a power burn. */
  highlightedCardIds: string[];
}

/** The cards of every PLAYED event by `seat` in the batch, in order. */
function playedBy(events: readonly GameEvent[], seat: number): Card[] {
  const out: Card[] = [];
  for (const e of events) if (e.type === "PLAYED" && e.seat === seat) out.push(...e.cards);
  return out;
}

/** The pile as it stood when it burned: the pile before the batch plus the cards played in it. */
export function burningPile(viewBefore: GameView, events: readonly GameEvent[], burnerSeat: number): Card[] {
  return [...viewBefore.pile, ...playedBy(events, burnerSeat)];
}

/**
 * The moment a batch starts, or null. A moment starts on a PILE_BURNED that comes from a play. Not
 * for: a blind flip (its own mystery sticker shows the card), a burn that opens a slap window (the
 * pop-up needs the table live; the plain Burned! sticker shows), a batch with no view before it.
 * Jokers leave silently (no PILE_BURNED), so they never start one.
 */
export function burnMoment(events: readonly GameEvent[], viewBefore: GameView | null | undefined): BurnMoment | null {
  if (!viewBefore) return null;
  const burn = events.find((e): e is Extract<GameEvent, { type: "PILE_BURNED" }> => e.type === "PILE_BURNED");
  if (!burn) return null;
  if (events.some((e) => e.type === "BLIND_FLIP_FAILED" || e.type === "SLAP_WINDOW_OPENED")) return null;
  if (events.some((e) => e.type === "PLAYED" && e.blind === true)) return null;

  const burnerSeat = burn.bySeat;
  const pile = burningPile(viewBefore, events, burnerSeat);
  const topFour = pile.length >= 4 && pile.slice(-4).every((c) => c.rank === pile[pile.length - 1].rank);
  const counter = events.some((e) => e.type === "JOKER_COUNTERED");
  const steal = !counter && viewBefore.phase === "turn" && burnerSeat !== viewBefore.activeSeat;

  const burnRank = rankOf("burn", viewBefore.config);
  if (topFour) {
    const top = pile.slice(-4);
    return {
      cause: steal ? "steal" : "fourKind",
      burnerSeat,
      stolenFromSeat: steal ? viewBefore.activeSeat : null,
      rank: top[0].rank,
      highlightedCardIds: top.map((c) => c.id),
    };
  }
  const played = playedBy(events, burnerSeat);
  return {
    cause: steal ? "steal" : "power",
    burnerSeat,
    stolenFromSeat: steal ? viewBefore.activeSeat : null,
    rank: burnRank,
    highlightedCardIds: played.map((c) => c.id),
  };
}

/** The sticker text over the pile. */
export function burnTagText(m: Pick<BurnMoment, "cause" | "rank">): string {
  if (m.cause === "steal") return "Steal!";
  if (m.cause === "fourKind") return "Four of a kind";
  return m.rank ? `${m.rank} burns` : "Burn";
}

/** The line under the tag: "you" or the name, with the verb for the cause ("you stole the turn"). */
export function burnWhoText(m: Pick<BurnMoment, "cause">, who: string): string {
  const mine = who === "you";
  if (m.cause === "steal") return mine ? "You stole the turn" : `${who} stole the turn`;
  return mine ? "You burned the pile" : `${who} burned the pile`;
}

function dropIds(cards: readonly Card[], ids: ReadonlySet<string>): Card[] {
  return cards.filter((c) => !ids.has(c.id));
}

function withoutPlayed(seat: SeatView, played: readonly Card[], blindCount: number): SeatView {
  if (played.length === 0 && blindCount === 0) return seat;
  const ids = new Set(played.map((c) => c.id));
  const faceUp = dropIds(seat.faceUp, ids);
  const fromFaceUp = seat.faceUp.length - faceUp.length;
  const hand = seat.hand ? dropIds(seat.hand, ids) : null;
  const fromHand = seat.hand ? seat.hand.length - (hand?.length ?? 0) : played.length - fromFaceUp;
  return {
    ...seat,
    faceUp,
    hand,
    handCount: Math.max(0, seat.handCount - fromHand),
    holeCount: Math.max(0, seat.holeCount - blindCount),
  };
}

/**
 * The view the table draws during the moment: the view from before the batch (so the old seat still
 * holds the turn), with the burning pile on the table (the cards played in the batch added) and the
 * burner's hand and table cards already without them. Never mutates its input.
 */
export function preBurnView(viewBefore: GameView, events: readonly GameEvent[], burnerSeat: number): GameView {
  const played = playedBy(events, burnerSeat);
  const blind = events.some((e) => e.type === "PLAYED" && e.seat === burnerSeat && e.blind === true) ? played.length : 0;
  return {
    ...viewBefore,
    pile: [...viewBefore.pile, ...played],
    seats: viewBefore.seats.map((s, i) => (i === burnerSeat ? withoutPlayed(s, played, blind) : s)),
  };
}

/** Marks a seat wears during the moment: a steal only. */
export type StealRole = "stealer" | "victim";

/** The steal role of `seat` for this moment, or undefined. */
export function stealRoleOf(m: BurnMoment | null | undefined, seat: number): StealRole | undefined {
  if (!m || m.cause !== "steal") return undefined;
  if (seat === m.burnerSeat) return "stealer";
  if (seat === m.stolenFromSeat) return "victim";
  return undefined;
}

/** The pill text for a steal role. */
export const STEAL_LABEL: Record<StealRole, string> = { stealer: "Stole the turn", victim: "Turn stolen" };
