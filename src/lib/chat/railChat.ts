import { isValidEmote, type EmoteKey } from "./emotes";
import { displayChatText } from "./filter";
import type { ChatMessage } from "./chatTypes";

// Pure parts of the rail chat (spec 2.5). The server sets the sender and `side`; the browser never
// trusts a payload: this checks the shape and cleans the text before anything is shown.

export type RailSide = "rail" | "table";

/** A rail chat message: a chat message plus which side the sender is on and a display badge. */
export interface RailChatMessage extends ChatMessage {
  side: RailSide;
}

/**
 * The small badge beside a name: players at the table are marked "Player", a signed-in non-member
 * watching a public league "Guest", a member on the rail has none. `guest` comes from the server
 * (the relay says who is a guest); the browser never works it out from ids.
 */
export function railBadge(side: RailSide, guest = false): string | undefined {
  if (side === "table") return "Player";
  return guest ? "Guest" : undefined;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** The payload of a `chat` broadcast on the rail chat topic as a message; null when it is malformed. */
export function parseRailChat(raw: unknown): RailChatMessage | null {
  if (!isObj(raw)) return null;
  const { id, senderId, name, avatar, kind, text, emote, variant, side, at } = raw;
  // A table player is never a guest; only a rail sender can be.
  const guest = side !== "table" && raw.guest === true;
  if (typeof id !== "string" || !id || id.length > 64) return null;
  if (typeof senderId !== "string" || !senderId) return null;
  if (kind !== "text" && kind !== "emote") return null;
  const base = {
    id,
    senderId,
    name: typeof name === "string" && name ? name.slice(0, 60) : "Player",
    avatar: typeof avatar === "string" ? avatar : "♠",
    side: (side === "table" ? "table" : "rail") as RailSide,
    at: typeof at === "number" ? at : Date.now(),
  };
  if (kind === "text") {
    if (typeof text !== "string" || !text.trim()) return null;
    return { ...base, kind: "text", text: displayChatText(text.slice(0, 200)), badge: railBadge(base.side, guest) };
  }
  if (!isValidEmote(emote, variant)) return null;
  return { ...base, kind: "emote", emote: emote as EmoteKey, variant: variant as number, badge: railBadge(base.side, guest) };
}

/** Appends a message to the kept list (the last `keep`); null when its id was already seen. */
export function appendRailChat(
  list: readonly RailChatMessage[],
  next: RailChatMessage,
  keep: number,
): RailChatMessage[] | null {
  if (list.some((m) => m.id === next.id)) return null;
  const out = [...list, next];
  return out.length > keep ? out.slice(out.length - keep) : out;
}
