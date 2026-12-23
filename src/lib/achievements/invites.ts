export const INVITE_GOAL = 2;

export interface InviteeFact {
  id: string;
  /** profiles.onboarded_at */
  onboardedAt: string | null;
}

export interface InviteeResult {
  profileId: string | null;
  finishedAt: string;
}

export interface QualifiedInvitees {
  count: number;
  /**
   * When the goal was reached: per invitee the later of onboarding and first finished game, then
   * the goal-th earliest of those. Null below the goal.
   */
  reachedAt: string | null;
}

/**
 * Invitees who count: onboarded (onboarded_at set) and with at least one finished game. Each
 * invitee counts once, however many games they played. Pure.
 */
export function countQualifiedInvitees(
  invitees: readonly InviteeFact[],
  results: readonly InviteeResult[],
  goal: number = INVITE_GOAL,
): QualifiedInvitees {
  const firstGame = new Map<string, string>();
  for (const r of results) {
    if (!r.profileId) continue;
    const prev = firstGame.get(r.profileId);
    if (prev === undefined || r.finishedAt < prev) firstGame.set(r.profileId, r.finishedAt);
  }
  const times: string[] = [];
  const seen = new Set<string>();
  for (const i of invitees) {
    if (seen.has(i.id) || !i.onboardedAt) continue;
    seen.add(i.id);
    const first = firstGame.get(i.id);
    if (first === undefined) continue;
    times.push(first > i.onboardedAt ? first : i.onboardedAt);
  }
  times.sort();
  return { count: times.length, reachedAt: times.length >= goal ? times[goal - 1] : null };
}
