import type { Trick } from "@/lib/journey/tricks";

// The one place that names every analytics event and its properties. Pure types and data:
// no PostHog, React or Next imports. Events are anonymous: never put a player name, email,
// chat text, room code or room id in a property.

/** "custom": a table with its own powers or joker count (2026-11-15). */
export type Ruleset = "basic" | "sa" | "custom";
export type GameMode = "live" | "practice";
/** The table every game is played on. Older events also carried "old" and "desktop" (the former arcade tables). */
export type TableKind = "felt";

type NoProps = undefined;

interface JourneyContext {
  level: number;
  boss: boolean;
  replay: boolean;
  balance: number;
  /** Catalog keys in stable order, joined by +, or "none". */
  loadout: string;
}

type JourneyFinish = JourneyContext & {
  star: number; place: number; powerUps: number; used_tricks: string;
  sim_version?: string;
  sim_games?: number;
  sim_wins?: number;
  sim_clears?: number;
  sim_used_1?: number;
  sim_used_2?: number;
};

export interface AnalyticsEvents {
  signup_started: NoProps;
  /**
   * A sign-up link was confirmed by a player who has not finished onboarding. It can repeat when
   * such a player signs in again before finishing, and it cannot be de-duplicated: in cookieless
   * mode there is no stable id to count unique players by.
   */
  signup_finished: NoProps;
  welcome_finished: NoProps;
  room_created: { ruleset: Ruleset; turn_seconds: number; league: boolean };
  room_joined: { via: "code" | "link" };
  /** `players` is left out when the roster of the new round is not known at the call site. */
  game_started: { players?: number; mode: GameMode; ruleset: Ruleset };
  game_finished: {
    players: number;
    mode: GameMode;
    ruleset: Ruleset;
    /** The viewer's finishing position, 1 = winner. */
    position: number;
    was_shithead: boolean;
    table: TableKind;
  };
  practice_started: { ruleset: Ruleset };
  /** A league was created (the server confirmed it). Which league is never sent. */
  league_created: { visibility: "invite_only" | "request" | "public"; ruleset: Ruleset };
  /** Someone pressed Request to join on a By request league (the server confirmed it). No league or player id. */
  league_request_sent: NoProps;
  /** An admin changed a league's level (the server confirmed it). Only the new level; never a league id. */
  league_level_changed: { to: "invite_only" | "request" | "public" };
  /**
   * An invitation key was used on a room or league (DEV-589): `native` the share sheet finished (not
   * when it was closed), `copy` the link was copied, `whatsapp` / `sms` / `email` / `telegram` the
   * link key was pressed, `qr` the QR code was shown (a phone opens it on demand). Says "shared",
   * never "delivered". No ids, names, codes or URLs.
   */
  invite_shared: {
    via: "native" | "copy" | "whatsapp" | "sms" | "email" | "telegram" | "qr";
    kind: "room" | "league" | "ruleset";
  };
  /** Start star is the rules tier. Finish star is the rating (zero for bosses and losses). */
  journey_started: JourneyContext & { star: number };
  journey_resumed: JourneyContext & { stage: string };
  journey_trick_used: JourneyContext & { trick: Trick };
  journey_quit: JourneyContext & { stage: string; used_tricks: string };
  journey_retry: JourneyContext & { after_clear: boolean };
  journey_won: JourneyFinish;
  journey_passed: JourneyFinish;
  journey_lost: JourneyFinish;
  /**
   * A story scene ended (DEV-825): `finished` by the last tap, or `skipped` with `line`, the zero-based number of
   * the line it was skipped on. The scene id ("prologue", "grandma-intro", ...) only: never a name, email,
   * profile id or level progress.
   */
  journey_scene: { id: string; outcome: "finished" | "skipped"; line?: number };
  /** A player saved a table skin (DEV-1009): the skin id only, never a name, profile id or progress. */
  table_skin_changed: { skin: string };
  /**
   * A story clip between levels ended (DEV-906): `finished` by Continue after the end, or `skipped` (Skip, Escape,
   * or Continue on the poster without watching). The beat id ("beat-1", ...) only: no name, profile id or progress.
   */
  journey_video: { id: string; outcome: "finished" | "skipped"; source?: "rewatch" };
  /**
   * Someone opened the rail to watch a live game (DEV-600): from the league's Live now strip
   * (`live_strip`) or a shared link (`link`); `public_league` is a guest, a non-member watching a
   * public league's rail. Never a league, room, game or player id.
   */
  rail_started: { source: "live_strip" | "link" | "public_league" };
  /**
   * A rail chat message was sent: `text` or `emote`. Never the text, an emote name, or a
   * league, room, game or player id. A static test keeps ids out of every `track()` call here.
   */
  rail_chat_sent: { kind: "text" | "emote" };
  /** A player deleted their own account (the server confirmed it). Anonymous: no ids, no properties. */
  account_deleted: NoProps;
  /**
   * Live move latency (DEV-557), sampled at most one in three. Numbers in ms, rounded to 10; no
   * ids. `own`: a move this player sent (`action_ms` fetch to response, `server_ms` the server's
   * own total, `view_ms` sent to view shown). `remote`: another player's move (`view_ms`
   * broadcast received to view shown). `via` (remote only): `push` the view arrived on the
   * private per-player topic (no fetch), `fetch` it was fetched after the broadcast.
   */
  live_move_timing: { kind: "own" | "remote"; action_ms?: number; server_ms?: number; view_ms?: number; via?: "push" | "fetch" };
}

export type EventName = keyof AnalyticsEvents;

const NAMES: Record<EventName, true> = {
  signup_started: true,
  signup_finished: true,
  welcome_finished: true,
  room_created: true,
  room_joined: true,
  game_started: true,
  game_finished: true,
  practice_started: true,
  league_created: true,
  league_request_sent: true,
  league_level_changed: true,
  invite_shared: true,
  journey_started: true,
  journey_retry: true,
  journey_quit: true,
  journey_trick_used: true,
  journey_resumed: true,
  journey_won: true,
  journey_passed: true,
  journey_lost: true,
  journey_scene: true,
  table_skin_changed: true,
  journey_video: true,
  rail_started: true,
  rail_chat_sent: true,
  account_deleted: true,
  live_move_timing: true,
};

export const EVENT_NAMES = Object.keys(NAMES) as EventName[];
