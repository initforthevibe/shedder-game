// Who PostHog may name (DEV-903). Pure: no PostHog, React, Next or Supabase imports.
//
// Only a signed-in player is identified, and only by their random account id (a uuid). Never an
// email, a name, a room or a chat line. Signed-out visitors stay on the cookieless, anonymous setup.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The few facts kept on a person. Everything here is already known to the player's own account. */
export interface PersonProps {
  /** "2026-11": the month the account was created. */
  signup_month: string;
}

export interface Identity {
  id: string;
  props: PersonProps;
}

/** The browser's "do not track" signals. Either one on means: do not identify. */
export interface PrivacySignals {
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
}

export function privacySignalOn(signals: PrivacySignals): boolean {
  const dnt = signals.doNotTrack;
  return dnt === "1" || dnt === "yes" || signals.globalPrivacyControl === true;
}

/** "2026-11" from a timestamp, or null when it does not parse. */
export function signupMonth(createdAt: string | undefined): string | null {
  if (!createdAt) return null;
  const t = Date.parse(createdAt);
  if (Number.isNaN(t)) return null;
  return new Date(t).toISOString().slice(0, 7);
}

/**
 * The identity to send for a signed-in user, or null: no user, an id that is not a uuid, or a
 * browser that asked not to be tracked.
 */
export function identityFor(
  user: { id?: string; created_at?: string } | null | undefined,
  signals: PrivacySignals,
): Identity | null {
  if (!user?.id || !UUID_RE.test(user.id)) return null;
  if (privacySignalOn(signals)) return null;
  const month = signupMonth(user.created_at);
  return { id: user.id.toLowerCase(), props: { signup_month: month ?? "unknown" } };
}
