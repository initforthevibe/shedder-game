/** An invitee's account must be younger than this at the moment they take the seat or join. */
export const INVITE_WINDOW_MS = 48 * 60 * 60 * 1000;

export interface InviterInput {
  /** The player being seated or joining. */
  inviteeId: string;
  /** Who shared the room or league: the room host or the league admin. Null when nobody is known. */
  hostId: string | null;
  /** profiles.created_at of the invitee. */
  inviteeCreatedAt: string;
  /** The invitee's recorded inviter today (profile_invites), or null. */
  existingInviter: string | null;
  now: Date;
}

/**
 * Who, if anyone, gets credit for bringing `inviteeId` in. Pure.
 * Needs a known host who is not the invitee, no inviter yet (first inviter wins) and an account
 * created in the last 48 hours, so long-time friends seated in a new room do not count as invited.
 */
export function inviterFor(input: InviterInput): string | null {
  const { inviteeId, hostId, inviteeCreatedAt, existingInviter, now } = input;
  if (!hostId || hostId === inviteeId) return null;
  if (existingInviter) return null;
  const created = Date.parse(inviteeCreatedAt);
  if (Number.isNaN(created)) return null;
  const age = now.getTime() - created;
  if (age < 0 || age > INVITE_WINDOW_MS) return null;
  return hostId;
}
