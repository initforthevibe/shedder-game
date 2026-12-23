/**
 * The pure parts of the "moment" sounds (supplied files, see docs/sounds.md): where they
 * live, which one a batch of game events plays, how the wow file is trimmed, and when the
 * cricket starts. The Web Audio calls live in `sound.ts`; the stickers and the clock that drive
 * them are in `GameTableView`.
 */

import type { GameEvent } from "@/engine/types";

export type MomentSoundId = "boom" | "faaah" | "wow" | "swiper" | "nominate" | "correct" | "duck" | "turnStart" | "eagle" | "slapBell" | "slapPenalty" | "scratch" | "rewind" | "shuffle" | "buzzer" | "coins" | "cricket" | "tap" | "slam" | "click" | "knock";

/** Static files on the site's own origin. */
export const MOMENT_SOUND_URLS: Record<MomentSoundId, string> = {
  boom: "/sounds/boom.mp3",
  faaah: "/sounds/faaah.mp3",
  wow: "/sounds/wow.mp3",
  swiper: "/sounds/swiper.mp3",
  click: "/sounds/click.mp3",
  nominate: "/sounds/nominate.mp3",
  correct: "/sounds/correct.mp3",
  duck: "/sounds/duck.mp3",
  turnStart: "/sounds/turn-start.mp3",
  eagle: "/sounds/eagle.mp3",
  slapBell: "/sounds/slap-bell.mp3",
  slapPenalty: "/sounds/slap-penalty.mp3",
  scratch: "/sounds/skip.mp3",
  rewind: "/sounds/reverse.mp3",
  shuffle: "/sounds/shuffle.mp3",
  buzzer: "/sounds/timeout.mp3",
  coins: "/sounds/tax.mp3",
  cricket: "/sounds/cricket.mp3",
  tap: "/sounds/tap.mp3",
  slam: "/sounds/slam.mp3",
  knock: "/sounds/knock.mp3",
};

/** The wow file is 4.2 s long; only its first 1.5 s play, with a short fade-out, done in code. */
export const WOW_TRIM = { playMs: 1500, fadeMs: 150 } as const;
/** The nominate file is 4.6 s long; only its first 3 s play, with a 200 ms fade-out, done in code. */
export const NOMINATE_TRIM = { playMs: 3000, fadeMs: 200 } as const;
/** The slam file is 2.3 s long; only its first 1.2 s play, with a 150 ms fade-out, done in code. */
export const SLAM_TRIM = { playMs: 1200, fadeMs: 150 } as const;
/** The outcome sound (wrong card, party blower) follows the slam by this long, on the audio clock. */
export const SLAM_OUTCOME_DELAY_MS = 300;
/** The eagle file (the owner's "rahhh", 3.2 s) has one screech of about 2.3 s and a short tail; only the screech plays, with a 250 ms fade-out. */
export const EAGLE_TRIM = { playMs: 2300, fadeMs: 250 } as const;
/** The reverse (queen) swoosh is 0.36 s long; it plays whole, with a 60 ms fade-out. */
export const REWIND_TRIM = { playMs: 400, fadeMs: 60 } as const;
/** The cash register file is 4.1 s long; only its first 1.3 s play, with a 250 ms fade-out. */
export const COINS_TRIM = { playMs: 1300, fadeMs: 250 } as const;
/** The slap-penalty slide whistle is 2.1 s long; only its first 1.6 s play, with a 200 ms fade-out. */
export const SLAP_PENALTY_TRIM = { playMs: 1600, fadeMs: 200 } as const;
export type Trim = { playMs: number; fadeMs: number };

/**
 * Which sound may cut which off. A sound that starts cuts off every playing sound of a LOWER
 * rank that can be cut (the nominate sound), and the cricket is cut by everything. The rank is
 * the priority order: last-card showdown sounds, party blower, shithead reveal and their
 * stand-ins (`showdown`) > duck (a failed mystery card) > faaah > boom > nominate > correct > swiper > wow.
 */
export const SOUND_RANK = {
  showdown: 100,
  duck: 70,
  faaah: 60,
  boom: 50,
  nominate: 40,
  correct: 30,
  swiper: 25,
  slapBell: 45,
  eagle: 35,
  knock: 32,
  buzzer: 26,
  scratch: 24,
  rewind: 24,
  slapPenalty: 28,
  coins: 22,
  wow: 20,
  shuffle: 12,
  turnStart: 10,
  cricket: 0,
} as const;

/**
 * How much of a buffer of `durationMs` plays and where its fade-out starts and how long it is,
 * all in seconds. Without a trim the whole file plays with no fade. A broken duration plays nothing.
 */
export function trimPlan(durationMs: number, trim: Trim | null): { playS: number; fadeStartS: number; fadeS: number } {
  if (!(durationMs > 0)) return { playS: 0, fadeStartS: 0, fadeS: 0 };
  if (!trim) return { playS: durationMs / 1000, fadeStartS: durationMs / 1000, fadeS: 0 };
  const playMs = Math.min(durationMs, trim.playMs);
  const fadeMs = Math.min(trim.fadeMs, playMs);
  return { playS: playMs / 1000, fadeStartS: (playMs - fadeMs) / 1000, fadeS: fadeMs / 1000 };
}

/** What a batch of game events contains, as seen from this device. */
export type BatchSoundInput = {
  /** A last-card showdown starts with this batch (its own sounds play). */
  showdown: boolean;
  /** The party blower plays for this batch (a win or an exit). */
  party: boolean;
  /** I am the shithead and the game ends with this batch (the reveal plays at game over). */
  shithead: boolean;
  /** An illegal card was played and eaten (Expert table): by me, or by someone else. */
  misplay: "mine" | "other" | null;
  /** A slap penalty card was dealt: to me, or to someone else. */
  slap: "mine" | "other" | null;
  /** Someone took the pile (a pick-up, a joker stand-off eaten, a wrong card eaten): me, or someone else. */
  pickup: "mine" | "other" | null;
  /** A joker was thrown at a player (`JOKER_THROWN`): boom for everyone. */
  jokerThrown: boolean;
  /** A joker was countered back (`JOKER_COUNTERED`): faaah for everyone. */
  jokerCountered: boolean;
  /** The pile burned. */
  burn: boolean;
  /** An Ace player just named a target (`NOMINATED`). */
  nominate: boolean;
  /**
   * A blind (mystery) card was flipped and was a valid play (played or burned), outside a
   * last-card showdown: mine, or someone else's. The mystery sticker is shown for it and
   * replaces the burn sticker.
   */
  flip: "mine" | "other" | null;
  /**
   * A mystery card was flipped and was not a valid play (`BLIND_FLIP_FAILED`), outside a last-card
   * showdown: mine, or someone else's. Everyone hears the duck toy, the flipper too (owner's
   * change 2026-11-22; the flipper used to hear faaah and the others the wrong-card "oof").
   */
  flipFailed: "mine" | "other" | null;
  /** A slap window opened (`SLAP_WINDOW_OPENED`): the desk bell for everyone. */
  slapWindow: boolean;
  /** Someone took the turn from the player on turn (`TURN_STOLEN`): the eagle for everyone. */
  turnStolen: boolean;
  /** One or more players were skipped (`PLAYERS_SKIPPED`): the dart-board impact (file `skip.mp3`, id `scratch`). */
  skipped: boolean;
  /** The direction was reversed (`DIRECTION_REVERSED`): the swoosh (file `reverse.mp3`, id `rewind`). */
  reversed: boolean;
  /** A turn clock ran out (`TURN_TIMED_OUT`): the buzzer. */
  timedOut: boolean;
  /** The stupid tax was applied (`TAX_APPLIED`): the coins. */
  tax: boolean;
  /** The game started, after the swap phase (`GAME_STARTED`): the card shuffle. */
  gameStarted: boolean;
  /** A player just played down to their last card (the SHITHEAD! balloon): the knock, for everyone. */
  lastCard: boolean;
};

/** The batch sound: one of the moment files that is not a base layer or a clock sound. */
export type BatchSoundId = Exclude<MomentSoundId, "cricket" | "turnStart" | "tap" | "slam" | "click">;

/**
 * The one batch sound, or null. Most specific wins: last-card showdown sounds, party blower and
 * shithead reveal (those play elsewhere, so they only silence this) > duck (a mystery card that was not valid, for everyone, the flipper too) > faaah (I take the pile
 * myself, my own misplay or slap penalty; a watcher hears the swiper or nothing for those; also a
 * joker countered back, for everyone) >
 * boom (a joker thrown, for everyone) > nominate > slap window (desk bell) > turn stolen (eagle) > correct (a valid mystery card, for everyone; it replaces the burn
 * sticker, so no wow with it) > swiper (someone else takes the pile) > wow. Taking the pile yourself plays
 * faaah on your device and the swiper on everyone else's. Jokers leave the game silently (the engine emits no PILE_BURNED for them),
 * so a joker stand-off that ends in eating is a plain pick-up: swiper. The swiper also ranks above
 * wow, so a batch with any pick-up never plays wow.
 */
export function pickBatchSound(i: BatchSoundInput): BatchSoundId | null {
  if (i.showdown || i.party || i.shithead) return null;
  // A mystery card that is not valid: the duck toy for everyone, the flipper too. The flipper also
  // takes the pile (pickup "mine"), so this comes before faaah.
  if (i.flipFailed) return "duck";
  if (i.pickup === "mine" || i.misplay === "mine" || i.slap === "mine" || i.jokerCountered) return "faaah";
  if (i.jokerThrown) return "boom";
  if (i.nominate) return "nominate";
  if (i.slapWindow) return "slapBell";
  if (i.turnStolen) return "eagle";
  // A valid mystery card: correct for everyone (owner's change 2026-11-15; it was the flipper's
  // only). The mystery sticker replaces the burn sticker, so a successful flip plays no wow.
  if (i.flip) return "correct";
  // A player announces their last card (owner 2026-11-24): the knock, above the small event sounds
  // (skip, reverse, burn, ...) and below the ones that need an answer or are a consequence for someone.
  if (i.lastCard) return "knock";
  // A turn clock ran out: the buzzer, instead of the swiper, for those who did not time out
  // (the one who timed out takes the pile and hears faaah above).
  if (i.timedOut) return "buzzer";
  if (i.skipped) return "scratch";
  if (i.reversed) return "rewind";
  if (i.pickup === "other") return "swiper";
  if (i.tax) return "coins";
  if (i.burn) return "wow";
  // Someone else took a slap penalty (mine plays faaah above); a burn in the same batch wins.
  if (i.slap === "other") return "slapPenalty";
  if (i.gameStarted) return "shuffle";
  return null;
}

/** At most this many taps per batch, one per card landing, this far apart (ms) so each is audible. */
export const TAP_MAX = 4;
export const TAP_SPACING_MS = 90;

/**
 * How many taps a batch of game events gets: one per card (or set of cards) landing on the pile,
 * not per card, at most `TAP_MAX`. That is every PLAYED event and every JOKER_COUNTERED (the
 * engine pushes the countering joker on the pile and emits only that event). A wrong card
 * (Expert misplay that eats the pile) is no play: the engine emits MISPLAY_EATEN without a
 * PLAYED, so it gets no tap and faaah stays alone. The tap is a base layer and takes no part in
 * the one-sound-per-batch choice.
 *
 * `deferLastFlip`: a successful last-card mystery flip is a showdown, its card is revealed at the
 * pay-off, so its blind PLAYED gets no tap now (the pay-off plays it, see `Showdown`).
 */
export function tapCount(events: readonly GameEvent[], opts: { deferLastFlip?: boolean } = {}): number {
  let n = 0;
  for (const e of events) {
    if (e.type === "JOKER_COUNTERED") n += 1;
    else if (e.type === "PLAYED" && !(opts.deferLastFlip && e.blind === true)) n += 1;
  }
  return Math.min(n, TAP_MAX);
}

/**
 * What the pay-off of a last-card showdown (the reveal, when the drum roll ends) plays, on every
 * device: the table slam (it replaces the tap an "out" flip used to get at the reveal; the caller
 * plays no tap there), then, `SLAM_OUTCOME_DELAY_MS` later, the wrong-card sound on "eat" (everyone)
 * or the party blower on "out" (the flipper's own device only, `party`; watchers hear just the
 * slam). `slamAllowed` false (Sound or Effects off: only Reminders may be on): no slam, so the
 * outcome sound has nothing to follow and starts at once.
 */
export function showdownPayoff(
  result: "out" | "eat",
  party: boolean,
  slamAllowed: boolean = true,
): { slam: boolean; outcome: "wrongCard" | "partyBlower" | null; outcomeDelayMs: number } {
  const outcome = result === "eat" ? "wrongCard" : party ? "partyBlower" : null;
  return { slam: slamAllowed, outcome, outcomeDelayMs: slamAllowed ? SLAM_OUTCOME_DELAY_MS : 0 };
}

/**
 * Milliseconds still to wait for something due at `startAtS` on the audio clock when the clock
 * reads `nowS`; 0 when it is due or past. A fallback that waited for a file for some time only
 * waits what is left of its offset.
 */
export function remainingDelayMs(startAtS: number, nowS: number): number {
  const ms = (startAtS - nowS) * 1000;
  return ms > 0 ? ms : 0;
}

/** Start offsets in seconds, on the audio clock, of the taps of a batch: 0, 0.09, 0.18, ... (capped). */
export function tapOffsetsS(count: number): number[] {
  const n = Math.min(Math.max(0, Math.floor(Number.isFinite(count) ? count : 0)), TAP_MAX);
  return Array.from({ length: n }, (_, i) => (i * TAP_SPACING_MS) / 1000);
}

/** The cricket starts when this much of the turn clock is left. */
export const CRICKET_WARN_MS = 5000;

/** The short fade when the cricket is cut off. */
export const CRICKET_FADE_MS = 120;

/**
 * Milliseconds from now until the cricket should start for the turn that ends at `deadline`
 * (server time; `nowMs` is the skew-corrected server clock), or null for "not this turn": no
 * turn clock or deadline, a clock of 5 s or less (the turn starts at 5 s left), or 5 s or less
 * already left (a reload or rejoin), and null when the turn is not mine: only the player on the
 * clock hears it (`mine`). The caller schedules one timer per turn and cancels it, and fades the
 * sound, when the turn ends for any reason.
 */
export function cricketDelayMs(input: { deadline: number; turnMs: number; nowMs: number; mine: boolean }): number | null {
  const { deadline, turnMs, nowMs, mine } = input;
  if (!mine || !(deadline > 0) || !(turnMs > CRICKET_WARN_MS)) return null;
  const delay = deadline - nowMs - CRICKET_WARN_MS;
  return delay > 0 ? delay : null;
}
