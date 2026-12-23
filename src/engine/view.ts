import type { Card, GameState, Interrupt, Phase, RuleConfig, StealWindow, StupidTaxState } from "./types";

export interface SeatView {
  playerId: string;
  handCount: number;
  hand: Card[] | null; // populated only for the viewer's own seat
  faceUp: Card[];
  holeCount: number;   // hole cards are hidden even from their owner
  lockedSwap: boolean;
  out: boolean;
}

export interface GameView {
  youSeat: number | null; // null for spectators
  seats: SeatView[];
  drawCount: number;
  pile: Card[];
  burnedCount: number;
  direction: 1 | -1;
  activeSeat: number;
  phase: Phase;
  finishedOrder: string[];
  version: number;
  interrupt: Interrupt | null;
  mustAnswerNomination: boolean;
  turnDeadline: number;
  config: RuleConfig;
  steal: StealWindow | null;
  stupidTax: StupidTaxState | null;
  /** The viewer's own power-up counts; null for spectators and for seats without a grant. */
  myPowerUps: { blockers: number; draws: number } | null;
}

/** A seat as a spectator sees it: the `hand` key does not exist (absent is stronger than null). */
export type SpectatorSeat = Omit<SeatView, "hand">;

/** The table as a spectator on the league rail sees it: no own seat, no hand of anyone. */
export type SpectatorView = Omit<GameView, "youSeat" | "seats" | "myPowerUps"> & { seats: SpectatorSeat[] };

/**
 * What the league rail shows (spec 2026-11-19-league-spectating-design.md 2.3). Built from an
 * EXPLICIT field list, not from `viewFor(state, null)` with a key deleted: a field added to
 * `GameState` later is absent here until someone adds it on purpose. Everything below is already
 * public to every seated player (pile, face-up cards, counts, windows, config); no hand, no hole
 * card, no draw order, no burned card, no seed and no rng state is read at all.
 */
export function spectatorViewFor(state: GameState): SpectatorView {
  return {
    seats: state.seats.map((s) => ({
      playerId: s.playerId,
      handCount: s.hand.length,
      faceUp: s.faceUp,
      holeCount: s.hole.length,
      lockedSwap: s.lockedSwap,
      out: s.out,
    })),
    drawCount: state.drawPile.length,
    pile: state.pile,
    burnedCount: state.burned.length,
    direction: state.direction,
    activeSeat: state.activeSeat,
    phase: state.phase,
    finishedOrder: state.finishedOrder,
    version: state.version,
    interrupt: state.interrupt,
    mustAnswerNomination: state.mustAnswerNomination,
    turnDeadline: state.turnDeadline,
    config: state.config,
    steal: state.steal?.kind === "drawn" ? null : state.steal, // DEV-1172: private to the drawer
    stupidTax: state.stupidTax,
  };
}

export function viewFor(state: GameState, playerId: string | null): GameView {
  const idx = state.seats.findIndex((s) => s.playerId === playerId);
  const mine = idx >= 0 ? state.powerUps?.[idx] : undefined;
  return {
    youSeat: idx >= 0 ? idx : null,
    seats: state.seats.map((s, i) => ({
      playerId: s.playerId,
      handCount: s.hand.length,
      hand: i === idx ? s.hand : null,
      faceUp: s.faceUp,
      holeCount: s.hole.length,
      lockedSwap: s.lockedSwap,
      out: s.out,
    })),
    drawCount: state.drawPile.length,
    pile: state.pile,
    burnedCount: state.burned.length,
    direction: state.direction,
    activeSeat: state.activeSeat,
    phase: state.phase,
    finishedOrder: state.finishedOrder,
    version: state.version,
    interrupt: state.interrupt,
    mustAnswerNomination: state.mustAnswerNomination,
    turnDeadline: state.turnDeadline,
    config: state.config,
    // DEV-1172: a drawn-card window is shown only to the player who drew.
    steal: state.steal?.kind === "drawn" && state.steal.seat !== idx ? null : state.steal,
    stupidTax: state.stupidTax,
    myPowerUps: mine ? { blockers: mine.blockers, draws: mine.draws } : null,
  };
}
