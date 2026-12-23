import { RAIL_REACTION_MS } from "./limits";

// The rail reaction strip (spec 2.5): the last three emotes sent on the rail chat, each with the
// sender's small picture, for RAIL_REACTION_MS. Pure: the hook owns the timers. A rail emote is
// NEVER a seat bubble, so a spectator never looks like a player.

export const MAX_RAIL_REACTIONS = 3;

export interface RailReaction {
  /** The chat message id: one entry per message. */
  id: string;
  senderId: string;
  /** The sender's shown picture (character key or approved upload). */
  avatar: string;
  /** The emote image. */
  url: string;
  /** When it was added (ms). */
  at: number;
}

/** Adds a reaction (a message already in the list is ignored) and keeps only the newest three. */
export function addRailReaction(list: readonly RailReaction[], next: RailReaction): RailReaction[] {
  if (list.some((r) => r.id === next.id)) return [...list];
  return [...list, next].slice(-MAX_RAIL_REACTIONS);
}

/** Drops the reactions that have been up for `RAIL_REACTION_MS` or longer. */
export function expireRailReactions(list: readonly RailReaction[], now: number, ttl = RAIL_REACTION_MS): RailReaction[] {
  return list.filter((r) => now - r.at < ttl);
}
