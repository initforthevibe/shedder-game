import { createHmac } from "node:crypto";
import { isLivePending, reinviteAllowed, type ExistingInvite } from "./invites";

// Pure helpers for finding a player to invite by name or email (DEV-586). No Supabase, no React
// (node:crypto only for the keyed hash, server use).

export const NAME_MIN = 2;
export const NAME_MAX = 40;
export const FIND_LIMIT = 5;
export const EMAIL_MAX = 254;

/** Trim and collapse inner whitespace; null unless 2 to 40 characters. */
export function normaliseSearchName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim().replace(/\s+/g, " ");
  return name.length >= NAME_MIN && name.length <= NAME_MAX ? name : null;
}

/** Escape `%`, `_` and `\` so an `ilike` pattern matches the text exactly (no wildcards from the user). */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trim and lowercase; null when it is not a plausible address (a simple shape check, at most 254 characters). */
export function normaliseEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (email.length === 0 || email.length > EMAIL_MAX) return null;
  return EMAIL_RE.test(email) ? email : null;
}

/** Keyed hash of an address for rate-limit keys: the plain address never lands in a table. */
export function emailKey(email: string, secret: string): string {
  return createHmac("sha256", secret).update(email).digest("hex");
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "November 2026" from an ISO timestamp (UTC); an unreadable date gives "". */
export function memberSinceLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export interface FoundPlayer {
  id: string;
  name: string;
  avatar: string | null;
  /** Month and year only. */
  memberSince: string;
}

export interface NameMatch {
  id: string;
  name: string | null;
  avatar: string | null;
  createdAt: string;
}

/**
 * Search results: drops yourself, members, anyone with a pending invite or still inside the decline
 * cooldown (`invites` holds this league's rows by invitee), players without a name, then caps the
 * list. Oldest account first, so a result list is stable.
 */
export function pickMatches(
  matches: readonly NameMatch[],
  selfId: string,
  members: ReadonlySet<string>,
  invites: ReadonlyMap<string, ExistingInvite>,
  now: Date,
  limit: number = FIND_LIMIT,
): FoundPlayer[] {
  return matches
    .filter((m) => {
      if (m.id === selfId || members.has(m.id) || !m.name?.trim()) return false;
      const existing = invites.get(m.id) ?? null;
      if (isLivePending(existing, now)) return false;
      return reinviteAllowed(existing, now);
    })
    .sort((a, b) => {
      const t = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return t !== 0 ? t : a.id < b.id ? -1 : 1;
    })
    .slice(0, Math.max(0, limit))
    .map((m) => ({ id: m.id, name: m.name!.trim(), avatar: m.avatar, memberSince: memberSinceLabel(m.createdAt) }));
}
