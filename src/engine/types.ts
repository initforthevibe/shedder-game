import type { PowerMap } from "./powers";

export type Rank =
  | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10"
  | "J" | "Q" | "K" | "A" | "JOKER";

export type Suit = "S" | "H" | "D" | "C" | "X"; // X = joker

export interface Card {
  id: string; // unique across duplicate decks
  rank: Rank;
  suit: Suit;
}

/**
 * Extras that are switches, not powers. The fixed card switches of old (mirror5, under7, skip8,
 * reverseQ, nominateA, joker) are gone from this type: card powers live in `RuleConfig.powers`
 * and the joker count in `RuleConfig.jokers`. Rulesets stored before that change still carry the
 * old switches in their JSON; `powersOf` / `jokerCount` (powers.ts) read them.
 */
export interface CardToggles {
  fourKindSteal: boolean; // out-of-turn four-of-a-kind steal
  counterEight: boolean; // out-of-turn re-skip with the skip card (needs a rank with Skip)
}

export interface PrisonToggles {
  slap: boolean;             // Plan 2
  reverseOnDoubles: boolean; // Plan 2
  shaming: boolean;          // UI-level
  losersTax: boolean;        // Plan 2
  noSafetyNet: boolean;      // Plan: play any card, misplay eats
  tenOnLow: boolean;         // a 10 may only be played on a 9-or-lower top, never a 7
  /**
   * Table lock (DEV-579): strict table-top play. Off (the default): on the tableau (hand empty) any
   * card may be played and an illegal one eats the pile + that card into hand. On: only a card that
   * can beat the pile may be played from the tableau.
   */
  tableLock: boolean;
  /**
   * Legacy, read-only: the pre-DEV-579 switch (true = loose, false = strict, the old default). Never
   * written; read it only through `tableLocked` (src/engine/powers.ts), so stored tables keep playing
   * as they were created.
   */
  looseTableau?: boolean;
}

export interface TimerConfig {
  swapMs: number;       // 0 = no swap deadline
  turnMs: number;       // 0 = no turn deadline
  slapMs: number;       // slap window length (used only when prison.slap)
  jokerMs: number;      // joker counter window length
  nominationMs: number; // 0 = no deadline on picking a nomination target
  stealMs: number;       // four-of-a-kind steal window length
  taxMs: number;         // 0 = no deadline; else hard-forfeit window for the stupid-tax phase
}

export interface RuleConfig {
  /** Optional shared Tricks for private and practice tables. */
  tableTricks?: boolean;
  deckCount: 1 | 2;
  /**
   * Which rank carries which power (one power per rank). Always set on new rulesets; absent only
   * on rulesets stored before powers could move. Read it through `powersOf` (powers.ts).
   */
  powers?: PowerMap;
  /** Jokers in play: 0, 1, 2, 4, 6 or 8. Absent on old stored rulesets; read via `jokerCount`. */
  jokers?: number;
  /**
   * Ranks taken out of every deck (DEV-826: journey level 1 plays without Aces). Absent on every
   * ruleset that exists today (rooms, games and leagues), which means the full deck. Read only by
   * `buildDeck`; set only by the journey (`withoutRanks`, src/lib/journey/format.ts). A rank that
   * holds a power may not be removed (`rulesetProblem`).
   */
  removedRanks?: Rank[];
  /**
   * The name of the saved ruleset this table was set up from (display only: the engine never reads
   * it). Absent on Standard, Advanced and unsaved Custom tables.
   */
  name?: string;
  cards: CardToggles;
  prison: PrisonToggles;
  timers: TimerConfig;
}

const NO_PRISON: PrisonToggles = { slap: false, reverseOnDoubles: false, shaming: false, losersTax: false, noSafetyNet: false, tenOnLow: false, tableLock: false };
const DEFAULT_TIMERS: TimerConfig = { swapMs: 0, turnMs: 0, slapMs: 3000, jokerMs: 5000, nominationMs: 0, stealMs: 3000, taxMs: 120000 };

/** Standard: 2 reset, 5 mirror, 7 under, 10 burn; four-of-a-kind steal; no jokers. */
export function standardConfig(deckCount: 1 | 2 = 1): RuleConfig {
  return {
    deckCount,
    powers: { reset: "2", mirror: "5", under: "7", burn: "10" },
    jokers: 0,
    cards: { fourKindSteal: true, counterEight: false },
    prison: { ...NO_PRISON },
    timers: { ...DEFAULT_TIMERS },
  };
}

/** Advanced: Standard plus 8 skip, Q reverse, A nominate, two jokers per deck and counter-eight. */
export function advancedConfig(deckCount: 1 | 2 = 1): RuleConfig {
  const base = standardConfig(deckCount);
  return {
    ...base,
    powers: { ...base.powers, skip: "8", reverse: "Q", nominate: "A" },
    jokers: 2 * deckCount,
    cards: { fourKindSteal: true, counterEight: true },
  };
}

/** Old name of `standardConfig` (kept for existing callers and tests). */
export const basicConfig = standardConfig;
/** Old name of `advancedConfig` (kept for existing callers and tests). */
export const southAfricanConfig = advancedConfig;

export interface SeatState {
  playerId: string;
  hand: Card[];
  faceUp: Card[];
  hole: Card[];
  lockedSwap: boolean;
  out: boolean; // true once the player has shed all cards
}

export type Phase =
  | "swap" | "turn" | "finished"
  | "slapWindow" | "jokerStandoff" | "aceNomination" | "stupidTax";

export type StealWindow =
  | { kind: "fourKind"; deadline: number; rank: Rank; need: number }
  | { kind: "counterEight"; deadline: number; actor: number }
  /**
   * DEV-1172: the refill draw after your play gave you card(s) of the played rank. Only `seat` may
   * add exactly those `cardIds` (via the stealFourKind move). Private: views hide it from everyone
   * else, and no event announces it, so nobody learns what you drew.
   */
  | { kind: "drawn"; deadline: number; rank: Rank; seat: number; cardIds: string[] };

export type Interrupt =
  | {
      kind: "slap";
      deadline: number;
      taps: { seat: number; at: number }[];
      resumeSeat: number;     // the burner
      resumeGoAgain: boolean; // whether the burner plays again after the window
    }
  | { kind: "joker"; deadline: number; chain: number[] } // seats, in play order
  | { kind: "nomination"; deadline: number; nominator: number };

export interface StupidTaxState {
  winnerSeat: number;   // collects the tax
  shitheadSeat: number; // pays it
}

/** What a seat is granted at the deal (journey power-ups). */
export interface PowerUpGrant { blockers: number; draws: number; startJoker: boolean }
/** What a seat still holds during the game. `startJokerDealt` is false when the Starting Joker was not used. */
export interface PowerUpState { blockers: number; draws: number; startJokerDealt: boolean }

export interface GameState {
  config: RuleConfig;
  seats: SeatState[]; // seat index order = clockwise play order
  drawPile: Card[];   // top of pile = end of array
  pile: Card[];       // top of pile = end of array
  burned: Card[];
  direction: 1 | -1;
  activeSeat: number; // -1 during swap phase
  phase: Phase;
  finishedOrder: string[]; // playerIds, winner first; Shithead last once finished
  rngState: number;        // advancing PRNG state for in-game randomness
  version: number;         // bumped on every successful action
  interrupt: Interrupt | null;
  mustAnswerNomination: boolean; // active player must answer with 2/5/A/JOKER or eat
  turnDeadline: number;          // 0 = none
  steal: StealWindow | null;
  stupidTax: StupidTaxState | null; // set only during the "stupidTax" phase
  powerUps?: Record<number, PowerUpState>; // by seat index; absent when no seat has a grant
}

export type Action =
  | { type: "swapCards"; seat: number; handCardId: string; faceUpCardId: string; at?: number }
  | { type: "lockSwap"; seat: number; at?: number }
  | { type: "playCards"; seat: number; cardIds: string[]; at?: number }
  | { type: "pickUpPile"; seat: number; at?: number }
  | { type: "blindFlip"; seat: number; holeIndex: number; at?: number }
  | { type: "nominate"; seat: number; targetSeat: number; at?: number }
  | { type: "counterJoker"; seat: number; cardId: string; at?: number }
  /** The stand-off's receiver eats now instead of waiting out the window (same result as the timeout). */
  | { type: "acceptJoker"; seat: number; at?: number }
  /** Journey power-up: the receiver spends a Joker Blocker, nobody eats and the receiver takes the turn. */
  | { type: "blockJoker"; seat: number; at?: number }
  /** Journey power-up: a stuck player draws the top card of the draw pile into their hand, turn kept. */
  | { type: "extraDraw"; seat: number; at?: number }
  | { type: "slap"; seat: number; at: number }
  | { type: "stealFourKind"; seat: number; cardIds: string[]; at: number }
  | { type: "counterEight"; seat: number; cardIds: string[]; at: number }
  | { type: "stupidTaxSwap"; seat: number;
      takeZone: "faceUp" | "hole"; takeIndex: number;
      giveZone: "hand" | "faceUp" | "hole"; giveIndex: number; at?: number }
  | { type: "forceStartSwap"; at?: number }
  | { type: "resolveDeadline"; at: number };

export interface GameResult {
  playerId: string;
  position: number; // 1 = winner
  points: number;   // 4 / 2 / 1 by position, 0 for the shithead (scoring.ts)
  wasShithead: boolean;
}

export type GameEvent =
  | { type: "SWAP_LOCKED"; seat: number }
  | { type: "GAME_STARTED"; startingSeat: number }
  | { type: "PLAYED"; seat: number; cards: Card[]; blind?: boolean }
  | { type: "PILE_BURNED"; bySeat: number }
  | { type: "PICKED_UP"; seat: number; count: number }
  | { type: "BLIND_FLIP_FAILED"; seat: number; card: Card }
  | { type: "PLAYER_OUT"; seat: number; position: number }
  | { type: "GAME_FINISHED"; results: GameResult[] }
  | { type: "PLAYERS_SKIPPED"; count: number }
  | { type: "DIRECTION_REVERSED" }
  | { type: "NOMINATED"; bySeat: number; targetSeat: number }
  | { type: "JOKER_THROWN"; bySeat: number; targetSeat: number }
  | { type: "JOKER_COUNTERED"; bySeat: number }
  | { type: "JOKER_EATEN"; victimSeat: number; count: number }
  | { type: "JOKER_BLOCKED"; seat: number }
  | { type: "EXTRA_DRAWN"; seat: number }
  | { type: "SLAP_WINDOW_OPENED"; deadline: number }
  | { type: "SLAP_TAPPED"; seat: number; at: number }
  /** `from: "burned"`: the deck was empty, the card came from the burned pile; `noCard`: nothing to give. */
  | { type: "SLAP_PENALTY"; seat: number; from?: "burned"; noCard?: true }
  | { type: "TURN_TIMED_OUT"; seat: number }
  | { type: "TAX_APPLIED"; fromPlayerId: string; toPlayerId: string }
  | { type: "TAX_FORFEITED"; playerId: string }
  | { type: "STEAL_WINDOW_OPENED"; rank: Rank; need: number; deadline: number }
  | { type: "STEAL_WINDOW_CLOSED" }
  | { type: "TURN_STOLEN"; seat: number; rank: Rank }
  | { type: "QUICK_PLAYED"; seat: number; rank: Rank } // DEV-1172: added the drawn match
  | { type: "COUNTER_EIGHT_WINDOW_OPENED"; deadline: number }
  | { type: "COUNTER_EIGHT"; seat: number; count: number }
  | { type: "MISPLAY_EATEN"; seat: number; rank: Rank; count: number };

export interface RuleViolation {
  error: string;
}

export type ApplyResult = { state: GameState; events: GameEvent[] } | RuleViolation;

export function isViolation(r: ApplyResult): r is RuleViolation {
  return "error" in r;
}
