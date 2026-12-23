// Rate limits for joining a table by its six-character code. The code is the only secret, so
// guessing is limited per signed-in player (the Postgres limiter, check_rate_limit, like the other
// routes) and, more loosely, per client address, since accounts are free. Every attempt counts,
// hit or miss: a real player joins a handful of times, never ten in ten minutes.

export type JoinLimit = { key: string; limit: number; windowSeconds: number };

export const JOIN_CODE_WINDOW_SECONDS = 600;
export const JOIN_CODE_PER_PLAYER = 10;
export const JOIN_CODE_PER_ADDRESS = 60;

/** The limiter keys for one join-by-code attempt. The address check is skipped when unknown. */
export function joinByCodeLimits(userId: string, address: string | null): JoinLimit[] {
  const limits: JoinLimit[] = [
    { key: `room-join:${userId}`, limit: JOIN_CODE_PER_PLAYER, windowSeconds: JOIN_CODE_WINDOW_SECONDS },
  ];
  if (address) {
    limits.push({ key: `room-join-ip:${address}`, limit: JOIN_CODE_PER_ADDRESS, windowSeconds: JOIN_CODE_WINDOW_SECONDS });
  }
  return limits;
}

/**
 * The limiter keys for one league join attempt (`POST /api/leagues/join` by invite code,
 * `POST /api/leagues/[id]/join` by id). The invite code is 48 random bits, so guessing is limited
 * the same way as room codes: per player and, more loosely, per address. The two routes have their
 * own buckets, so joining a public league never eats into code guesses.
 */
export function leagueJoinLimits(kind: "code" | "id", userId: string, address: string | null): JoinLimit[] {
  const limits: JoinLimit[] = [
    { key: `league-join-${kind}:${userId}`, limit: JOIN_CODE_PER_PLAYER, windowSeconds: JOIN_CODE_WINDOW_SECONDS },
  ];
  if (address) {
    limits.push({ key: `league-join-${kind}-ip:${address}`, limit: JOIN_CODE_PER_ADDRESS, windowSeconds: JOIN_CODE_WINDOW_SECONDS });
  }
  return limits;
}

/** True when every limit still has room. Stops at the first that is exhausted. */
export async function allWithinLimits(
  limits: JoinLimit[],
  check: (key: string, limit: number, windowSeconds: number) => Promise<boolean>,
): Promise<boolean> {
  for (const l of limits) {
    if (!(await check(l.key, l.limit, l.windowSeconds))) return false;
  }
  return true;
}
