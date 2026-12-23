import { powersOf, type PowerId } from "@/engine";
import { POWER_INFO } from "@/lib/game/customRuleset";
import { DIFFICULTY_KEYS, difficultyFor, levelDifficulty, STARS, type Star } from "./difficulty";
import { LEVELS, LEVEL_COUNT, levelById, type JourneyLevel } from "./levels";
import { bestStarOf, isUnlocked, type BestStar, type JourneyProgress } from "./progress";
import { ruleSetFor } from "./tiers";

/**
 * Pure view helpers for the journey screens (DEV-594): which state each road node is in, where it
 * sits on the zig-zag, which star tiers a player may play and what each tier changes in plain words.
 * No React, no storage, no clock.
 */
export type NodeState = "locked" | "available" | "beaten";

export interface RoadNode {
  level: JourneyLevel;
  state: NodeState;
  /** Best star earned, 0 when not beaten. */
  stars: BestStar;
  /** The level the player should play next: the first unlocked level that is not beaten. */
  current: boolean;
  boss: boolean;
  /** Zig-zag offset from the road's centre line, -1 to 1. */
  offset: number;
}

/** The sideways offsets of the nodes, repeating: centre, right, centre, left. */
export const ZIGZAG: readonly number[] = [0, 1, 0, -1];

export function zigzagOffset(index: number): number {
  const n = ZIGZAG.length;
  return ZIGZAG[((index % n) + n) % n];
}

/** The level to play next, or null when every level is beaten. */
export function currentLevelId(progress: JourneyProgress): number | null {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    if (bestStarOf(progress, level) === 0) return isUnlocked(level, progress) ? level : null;
  }
  return null;
}

export function nodeState(level: number, progress: JourneyProgress): NodeState {
  if (bestStarOf(progress, level) > 0) return "beaten";
  return isUnlocked(level, progress) ? "available" : "locked";
}

/** The road nodes, level 1 first. */
export function roadNodes(progress: JourneyProgress): RoadNode[] {
  const current = currentLevelId(progress);
  return LEVELS.map((level, i) => ({
    level,
    state: nodeState(level.id, progress),
    stars: level.boss ? 0 : bestStarOf(progress, level.id),
    current: level.id === current,
    boss: level.boss !== undefined,
    offset: zigzagOffset(i),
  }));
}

/** Node x on a 0 to 100 road, `reach` percent either side of the centre. */
export function nodeX(offset: number, reach = 26): number {
  return 50 + offset * reach;
}

export interface RoadGeometry {
  /** One point per node, x in percent (0 to 100), y in px from the top of the road. */
  points: { x: number; y: number }[];
  height: number;
  /** An SVG path through the points in a 100 x height box. */
  path: string;
  /** One path per hop between two nodes (segment i joins node i and node i + 1). */
  segments: string[];
}

export const ROW_HEIGHT = 128;

export function roadGeometry(nodes: readonly RoadNode[], rowHeight = ROW_HEIGHT): RoadGeometry {
  const points = nodes.map((n, i) => ({ x: nodeX(n.offset), y: i * rowHeight + rowHeight / 2 }));
  const segments: string[] = [];
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const p = points[i];
    const mid = (prev.y + p.y) / 2;
    segments.push(`M ${prev.x} ${prev.y} C ${prev.x} ${mid}, ${p.x} ${mid}, ${p.x} ${p.y}`);
  }
  return { points, height: nodes.length * rowHeight, path: segments.join(" "), segments };
}

/**
 * The four Aces that open the castle (DEV-822): each boss before the king holds one, and it is yours
 * once that boss is beaten. Story and a payoff on the road only; levels already unlock in order.
 */
export const CASTLE_LEVEL = LEVEL_COUNT;
export const ACE_SLOTS = [
  { suit: "clubs", glyph: "\u2663", boss: "Glitter", level: 5 },
  { suit: "hearts", glyph: "\u2665", boss: "Harambe", level: 6 },
  { suit: "diamonds", glyph: "\u2666", boss: "Card Shark", level: 8 },
  { suit: "spades", glyph: "\u2660", boss: "The Reaper", level: 9 },
] as const;

/** The Town Hall: beating the Jester wins the royal seal, the fifth slot on the goal strip. */
export const JESTER_LEVEL = 10;

export interface AceSlot {
  suit: "spades" | "hearts" | "diamonds" | "clubs";
  glyph: string;
  boss: string;
  level: number;
  got: boolean;
}

export function aceSlots(progress: JourneyProgress): AceSlot[] {
  return ACE_SLOTS.map((a) => ({ ...a, got: bestStarOf(progress, a.level) >= 1 }));
}

/** The public path of a level's backdrop (files are numbered by level, named by theme). */
const BACKDROP_FILE: Record<number, string> = {
  1: "01-kitchen",
  2: "02-festival",
  3: "03-tavern",
  4: "04-lan",
  5: "05-disco",
  6: "06-zen",
  7: "07-space",
  8: "08-casino",
  9: "09-mansion",
  10: "10-townhall",
  11: "11-throne",
};

export function backdropFor(level: number): string | null {
  const file = BACKDROP_FILE[level];
  return file ? `/journey/${file}.webp` : null;
}

// Star tiers ------------------------------------------------------------------

export type TierState = "earned" | "open" | "locked";

export interface TierChoice {
  star: Star;
  state: TierState;
}

/**
 * The star tiers of a level for this progress. Star 1 is open once the level is. Higher difficulties unlock
 * with the previous star count, even when earned in one game. A tier is playable when it is
 * earned (replay) or open. A locked level has every tier locked.
 */
export function tierChoices(level: number, progress: JourneyProgress): TierChoice[] {
  const unlocked = isUnlocked(level, progress);
  const best = bestStarOf(progress, level);
  return STARS.map((star) => ({
    star,
    state: !unlocked ? "locked" : star <= best ? "earned" : star === best + 1 ? "open" : "locked",
  }));
}

export function isPlayableTier(level: number, star: number, progress: JourneyProgress): boolean {
  return tierChoices(level, progress).some((t) => t.star === star && t.state !== "locked");
}

/** The tier a player most likely wants: the next one to earn, or the top one once all are earned. */
export function defaultStar(level: number, progress: JourneyProgress): Star {
  const best = bestStarOf(progress, level);
  return Math.min(best + 1, 3) as Star;
}

/** What opens a locked level, in words. Empty for an open level. */
export function unlockHint(level: number, progress: JourneyProgress): string {
  if (isUnlocked(level, progress)) return "";
  const before = levelById(level - 1);
  return before ? `Beat ${before.title} to open this level.` : "";
}

// Tier text ---------------------------------------------------------------------

const DIAL_LINE: Record<(typeof DIFFICULTY_KEYS)[number], string> = {
  focusOnHuman: "aim their Aces at you",
  jokerCounterRate: "hit back at your jokers",
  reverseToFeed: "turn the table your way",
  holdJokers: "save jokers to hit you",
  avoidFeeding: "leave you fewer easy plays",
  swapWell: "put their best cards on the table",
  spendBigPile: "burn big piles",
  forcePickUp: "play what you can't answer",
  luckyFlip: "flip their blind cards with uncanny luck",
  holdPowers: "save their power cards",
};

/**
 * What a star tier does, in plain words, generated from the real difference between this tier's
 * ruleset and bot dials and the tier below it (nothing is written by hand per level). Star 1 has
 * no tier below: it is the level as it stands.
 */
export function tierChanges(level: number, star: Star): string[] {
  const cfg = ruleSetFor(level, star);
  if (!cfg) return [];
  const out: string[] = [];
  const lv = levelById(level);
  const dialsOf = (st: Star) => (lv ? levelDifficulty(lv, st) : difficultyFor(level, st));
  const dials = dialsOf(star);

  if (star === 1) {
    out.push("The level's own rules.");
    const mild = DIFFICULTY_KEYS.some((k) => dials[k] > 0);
    out.push(mild ? "The bots keep a mild eye on you." : "The bots play it straight.");
    return out;
  }

  const prev = ruleSetFor(level, (star - 1) as Star);
  if (!prev) return out;

  if (cfg.prison.tableLock && !prev.prison.tableLock) out.push("Table lock on: only valid table cards.");
  if (cfg.prison.noSafetyNet && !prev.prison.noSafetyNet) out.push("Expert: a wrong card eats the pile.");

  const before = powersOf(prev);
  const after = powersOf(cfg);
  for (const id of Object.keys(POWER_INFO) as PowerId[]) {
    const a = after[id];
    const b = before[id];
    if (a && !b) out.push(`${POWER_INFO[id].name} on the ${a} is added.`);
    else if (!a && b) out.push(`${POWER_INFO[id].name} is gone: the ${b} is a plain card.`);
    else if (a && b && a !== b) out.push(`${POWER_INFO[id].name} moves to the ${a}.`);
  }

  const prevDials = dialsOf((star - 1) as Star);
  const harder = DIFFICULTY_KEYS.filter((k) => dials[k] > prevDials[k]);
  if (harder.length > 0) {
    out.push(`The bots go after you harder: they ${harder.map((k) => DIAL_LINE[k]).slice(0, 3).join(", ")}.`);
  }
  return out;
}
