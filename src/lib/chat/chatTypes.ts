import type { EmoteKey } from "./emotes";

// The chat message types shared by the room chat and the rail chat. Types only, so the rail client
// can use them without importing the room chat hook (a static test keeps the two apart).

/** What a send did: it went out, it was too soon after the last one, or the content filter refused it. */
export type SendResult = "sent" | "slow" | "rejected";

export interface ChatMe {
  id: string;
  name: string;
  avatar: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  name: string;
  avatar: string;
  kind: "text" | "emote";
  text?: string;
  emote?: EmoteKey;
  variant?: number;
  at: number;
  /** A small label beside the name (rail chat marks players at the table). Display only. */
  badge?: string;
}
