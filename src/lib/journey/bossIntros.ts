import { levelById } from "./levels";

/**
 * Boss intros (DEV-762, brief docs/studio/briefs/2026-11-29-boss-intros.md): before each boss fight the boss makes a
 * short fighting-game entrance and says one line to the camera. Owner decision 2026-11-29: an intro BEFORE each
 * boss fight (the after-win Ace hand-over stays a story beat). Pure data and rules, no React, no storage.
 *
 * A boss has a still (the clip's first frame, always there) and, once the Studio has made it, a clip. Without a
 * clip the intro is the still with a slow push-in; with one it plays the clip and holds its last frame. The game
 * draws "BOSS", the name and the line, so nothing is baked into the pictures.
 */
export interface BossIntro {
  level: number;
  boss: string;
  /** The owner's line (2026-11-20, docs/superpowers/specs/2026-11-20-boss-cutscenes-design.md). */
  line: string;
  /** Portrait first frame, under public/. */
  still: string;
  /** The portrait clip, under public/, when it has been made. */
  clip?: string;
}

export const BOSS_INTROS: readonly BossIntro[] = [
  { level: 5, boss: "Glitter", line: "Bring it on, sugar. I've been expecting you.", still: "/journey/intros/boss-5.webp" },
  { level: 6, boss: "Harambe", line: "It was an inside job, kid. Let me show you.", still: "/journey/intros/boss-6.webp" },
  { level: 8, boss: "Card Shark", line: "Nice hand, kid, but fuhget about it.", still: "/journey/intros/boss-8.webp" },
  { level: 9, boss: "The Reaper", line: "It will be over soon, don't worry.", still: "/journey/intros/boss-9.webp" },
  { level: 10, boss: "The Jester", line: "Why so serious, hero? The joke's on you!", still: "/journey/intros/boss-10.webp" },
  {
    level: 11,
    boss: "Lord Shithead",
    line: "You crossed all these lands to challenge me for a mere deck of cards? Prepare to return empty handed, peasant!",
    still: "/journey/intros/boss-11.webp",
  },
];

export function introFor(level: number): BossIntro | null {
  return BOSS_INTROS.find((i) => i.level === level) ?? null;
}

/**
 * The intro to play when the player taps Play on a level: the first time per boss only (a replay key on the level
 * sheet shows it again). Null for a road level or a boss already introduced.
 */
export function introToPlay(level: number, seen: ReadonlySet<number>): BossIntro | null {
  const intro = introFor(level);
  return intro && !seen.has(level) ? intro : null;
}

/** Every intro's boss must be the boss of its level (a test keeps them in step). */
export function introMatchesLevel(intro: BossIntro): boolean {
  return levelById(intro.level)?.boss === intro.boss;
}

export const SEEN_INTROS_KEY = "shithead.journey.bossIntros";

/** The stored set of introduced boss levels; anything malformed reads as none. */
export function parseSeenIntros(raw: string | null): Set<number> {
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    return new Set(Array.isArray(list) ? list.filter((n): n is number => Number.isInteger(n) && introFor(n) !== null) : []);
  } catch {
    return new Set();
  }
}
