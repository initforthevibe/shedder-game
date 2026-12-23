/**
 * XP and levels, derived from game results only (nothing is stored).
 * A finished game is worth 10 XP plus 10 XP per league point it scored (winner 50, second 30,
 * third 20, shithead 10), so playing always counts and winning counts more.
 */
export const XP_PER_GAME = 10;
export const XP_PER_POINT = 10;
/** Level L starts at LEVEL_STEP * (L - 1)^2 XP: 50, 200, 450, 800 ... */
export const LEVEL_STEP = 50;

export function xpForGame(points: number): number {
  return XP_PER_GAME + XP_PER_POINT * Math.max(0, points);
}

/** XP at which `level` (1-based) begins. */
export function xpAtLevel(level: number): number {
  const l = Math.max(1, Math.floor(level));
  return LEVEL_STEP * (l - 1) * (l - 1);
}

export function levelForXp(xp: number): number {
  const safe = Math.max(0, xp);
  let level = Math.floor(Math.sqrt(safe / LEVEL_STEP)) + 1;
  // Guard float edges so xpAtLevel(level) <= xp < xpAtLevel(level + 1) always holds.
  while (xpAtLevel(level) > safe) level -= 1;
  while (xpAtLevel(level + 1) <= safe) level += 1;
  return level;
}

export interface LevelProgress {
  level: number;
  xp: number;
  /** XP earned inside this level. */
  into: number;
  /** XP the level spans. */
  span: number;
  /** 0 to 1. */
  fraction: number;
}

export function levelProgress(xp: number): LevelProgress {
  const safe = Math.max(0, Math.floor(xp));
  const level = levelForXp(safe);
  const start = xpAtLevel(level);
  const span = xpAtLevel(level + 1) - start;
  const into = safe - start;
  return { level, xp: safe, into, span, fraction: span > 0 ? into / span : 0 };
}
