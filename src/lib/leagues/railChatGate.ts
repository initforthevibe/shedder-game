// Rail chat for outsiders of a confirmed Public league (privacy tiers, spec 5.4): the account-age gate
// and the broadcast payload. Pure.

import { RAIL_OUTSIDER_MIN_ACCOUNT_HOURS } from "./limits";

const HOUR_MS = 3_600_000;

/**
 * An outsider may SEND (not read) only with an onboarded account at least
 * RAIL_OUTSIDER_MIN_ACCOUNT_HOURS old. A missing profile or an unreadable date does not pass.
 */
export function outsiderMayChat(
  profile: { onboarded_at: string | null; created_at: string } | null | undefined,
  now: Date,
): boolean {
  if (!profile || !profile.onboarded_at) return false;
  const created = Date.parse(profile.created_at);
  if (!Number.isFinite(created)) return false;
  return now.getTime() - created >= RAIL_OUTSIDER_MIN_ACCOUNT_HOURS * HOUR_MS;
}

export interface RailChatPayload {
  id: string;
  senderId: string;
  name: string;
  avatar: string;
  kind: "text" | "emote";
  text?: string;
  emote?: unknown;
  variant?: unknown;
  side: "table" | "rail";
  /** True only for a sender who is not a member of the room's league (an outsider). Absent otherwise. */
  guest?: true;
  at: number;
}

/** `guest` comes from server-side membership only, never from the request body. */
export function railChatPayload(input: Omit<RailChatPayload, "guest"> & { guest: boolean }): RailChatPayload {
  const { guest, ...rest } = input;
  return guest ? { ...rest, guest: true } : rest;
}

/** The fixed bodies of the outsider gate answers (the client maps the status to its own copy). */
export const OUTSIDER_CHAT_GATE_BODY = { error: "not available yet", code: "chat_gate" } as const;
export const OUTSIDER_CHAT_LIMIT_BODY = { error: "slow down: too many messages", code: "rate_limited" } as const;
