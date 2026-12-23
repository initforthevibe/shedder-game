/**
 * Fixed copy for the rail screens (DEV-600). The page never shows server text. Slice A owns
 * `src/lib/rail/errors.ts` for the routes; this file is only what the spectator screen says.
 */
export type RailFailureKind = "notAllowed" | "full" | "busy" | "rateLimited" | "signedOut" | "error";

/**
 * The fixed code a 409 carries (`{ error, code }`): "rail_busy" is the viewer's own limit of games,
 * anything else on a 409 (including an older body without a code) is a full game.
 */
export function railFailureKind(status: number, code?: unknown): RailFailureKind {
  if (status === 404) return "notAllowed";
  if (status === 409) return code === "rail_busy" ? "busy" : "full";
  if (status === 429) return "rateLimited";
  if (status === 401) return "signedOut";
  return "error";
}

export const RAIL_COPY: Record<RailFailureKind, { title: string; lede: string }> = {
  // The same words for a game that does not exist, a league you are not in and a table with rail off:
  // the screen must not tell them apart.
  notAllowed: {
    title: "Nothing to watch here",
    lede: "This game is not on air, or you can't watch it. Head back to your league to see what is live.",
  },
  full: {
    title: "The rail is full",
    lede: "Everyone who can fit on the rail is already watching this game. Try again in a minute.",
  },
  // The viewer's own limit, not the game's: the fix is to leave another game first.
  busy: {
    title: "You're already watching 2 games",
    lede: "You can watch two games at a time. Leave one of them, then come back to this one.",
  },
  rateLimited: {
    title: "Easy there",
    lede: "You opened the rail a lot of times in a row. Wait a little and try again.",
  },
  signedOut: {
    title: "Sign in to watch",
    lede: "Your session ended. Sign in again to get back on the rail.",
  },
  error: {
    title: "Couldn't reach the table",
    lede: "Something went wrong on the way to this game. Try again in a moment.",
  },
};

/** Standings are shown when a game ended; this is the line when we only know that it ended. */
export const RAIL_ENDED_COPY = {
  title: "That game is over",
  lede: "This game has finished. Your league has the final standings.",
};

export const RAIL_NEXT_GAME_COPY = {
  title: "Next game started",
  lede: "This table dealt a new game.",
};

/**
 * What the rail chat says when a send is refused (league privacy tiers: outsiders on a public
 * league's rail). Fixed copy: the page never shows server text. 429 is the per-player rate limit;
 * 403 and 404 are the chat gate (an onboarded account at least a day old) and also what a rail that
 * went away answers, so one line covers both without telling them apart.
 */
export type RailChatFailureKind = "rateLimited" | "gated" | "signedOut";

/** The refusal behind an HTTP status, or null for anything else (a 5xx is a hiccup, not a verdict). */
export function railChatFailureKind(status: number): RailChatFailureKind | null {
  if (status === 429) return "rateLimited";
  if (status === 403 || status === 404) return "gated";
  if (status === 401) return "signedOut";
  return null;
}

export const RAIL_CHAT_NOTICE: Record<RailChatFailureKind, string> = {
  rateLimited: "Easy there. You are sending too fast, wait a few seconds.",
  gated: "You can watch and read, but chatting needs an account that is at least a day old.",
  signedOut: "Your session ended. Sign in again to chat.",
};

/** How long a rate limit notice stays up. The gate and a lost session do not change on their own. */
export const RAIL_CHAT_NOTICE_MS = 6000;

/** The words of a guest's rail screen (a signed-in non-member watching a public league). */
export const RAIL_GUEST_COPY = {
  banner: "You're a guest",
  join: "Join",
  request: "Request to join",
  hint: "You are watching as a guest. Rail chat is for everyone watching; players only see it if they switch their Rail tab on.",
};
