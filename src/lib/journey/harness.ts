import { jokerCount, type GameState, type PowerUpGrant } from "@/engine";
import { applyBossEdge, bossEdgeFor, formatAtStar } from "./bossEdge";
import { difficultyFor, levelDifficulty, STARS, type Star } from "./difficulty";
import { formatOf, type FormatKind } from "./format";
import { LEVELS, type JourneyLevel } from "./levels";
import { playGame, SIM_PLAYER_IDS, type HumanSkill } from "./simulate";
import { createSeries, seriesReducer } from "./series";
import { ruleSetFor, ruleSetForLevel } from "./tiers";

/**
 * The win-rate harness: plays many seeded games of the reference human (`referenceHuman`, a plain
 * legal-move policy) against each (level, star) and counts how often the human finishes first.
 * Pure and deterministic for a given `games` and `humanSteals`.
 */
export interface HarnessOptions {
  /** Games per (level, star) cell. */
  games?: number;
  /** Chance the reference human takes an open steal / counter-eight window. */
  humanSteals?: number;
  /** "plain" (the spec's reference human) or "average" (default, see simulate.ts). */
  humanSkill?: HumanSkill;
  levels?: readonly number[];
  stars?: readonly Star[];
  /**
   * Power-ups (DEV-1165) given to the human seat. The reference human always blocks a joker it
   * would eat and always draws before picking up. Targets are measured WITHOUT them; a run with
   * them is information only. Absent: the harness plays exactly as before.
   */
  powerUps?: PowerUpGrant;
}

export interface Cell {
  level: number;
  star: Star;
  games: number;
  wins: number;
  /** Games that did not reach a first finisher (a stall; counted as losses). */
  stalls: number;
}

export const DEFAULT_GAMES = 300;
export const DEFAULT_HUMAN_STEALS = 0.5;
/** The calibration human: plain play plus a sensible swap and spending jokers/burns on big piles. */
export const DEFAULT_HUMAN_SKILL: HumanSkill = "average";
/** What an average human wins per star (the spec's targets); four players give 25% by chance. */
export const TARGET_RATE: Record<Star, number> = { 1: 0.3, 2: 0.2, 3: 0.12 };

export function measureCell(level: number, star: Star, opts: HarnessOptions = {}): Cell {
  // A level that is not a standard table (a boss duel, DEV-1002) is measured in its own format.
  const lv = LEVELS.find((l) => l.id === level);
  if (lv && formatOf(lv).kind !== "standard") {
    const c = measureLevel(lv, star, opts);
    return { level, star, games: c.runs, wins: c.wins, stalls: c.stalls };
  }
  const games = opts.games ?? DEFAULT_GAMES;
  const humanSteals = opts.humanSteals ?? DEFAULT_HUMAN_STEALS;
  const humanSkill = opts.humanSkill ?? DEFAULT_HUMAN_SKILL;
  const config = ruleSetFor(level, star)!;
  const difficulty = difficultyFor(level, star);
  let wins = 0;
  let stalls = 0;
  for (let i = 0; i < games; i++) {
    const r = playGame({ config, seed: `journey-${level}-${star}-${i}`, difficulty, humanSteals, humanSkill, stopAtFirstOut: true, powerUps: opts.powerUps });
    if (!r.finished) stalls++;
    else if (r.humanWon) wins++;
  }
  return { level, star, games, wins, stalls };
}

export function measureAll(opts: HarnessOptions = {}): Cell[] {
  const cells: Cell[] = [];
  for (const lv of opts.levels ?? LEVELS.map((l) => l.id)) {
    for (const star of opts.stars ?? STARS) cells.push(measureCell(lv, star, opts));
  }
  return cells;
}

const pct = (n: number): string => `${(n * 100).toFixed(1).padStart(5)}%`;

/** The table: one row per level, one column per star, with the targets in the header. */
export function formatTable(cells: readonly Cell[]): string {
  const levels = [...new Set(cells.map((c) => c.level))];
  const rows = ["level | star 1 (30%) | star 2 (20%) | star 3 (12%)", "------|--------------|--------------|-------------"];
  for (const lv of levels) {
    const cols = STARS.map((star) => {
      const c = cells.find((x) => x.level === lv && x.star === star);
      return c ? pct(c.wins / c.games) : "  n/a ";
    });
    rows.push(`${String(lv).padStart(5)} |    ${cols[0]}    |    ${cols[1]}    |    ${cols[2]}`);
  }
  return rows.join("\n");
}

/** Mean win rate per star over levels 5 to 10 (the range the targets are tuned for). */
export function lateMeans(cells: readonly Cell[]): Record<Star, number> {
  const mean = (star: Star): number => {
    const late = cells.filter((c) => c.star === star && c.level >= 5);
    return late.length === 0 ? NaN : late.reduce((a, c) => a + c.wins / c.games, 0) / late.length;
  };
  return { 1: mean(1), 2: mean(2), 3: mean(3) };
}

/**
 * Per format (DEV-714): one row per (level, star) for any level object, also levels that are not on
 * the road. A standard or duel cell counts single games won (first out); a series cell counts series
 * won (first to 2 wins, best of 3) and also reports the single games won inside them. The loop
 * breaker of the simulator is on here (two fixed policies can repeat for ever in a 1v1; see
 * `breakLoops` in simulate.ts); the road table above (`measureCell`) is unchanged.
 */
export interface FormatCell {
  level: number;
  title: string;
  kind: FormatKind;
  star: Star;
  /** Seats at the table: you plus the bots. */
  players: number;
  decks: 1 | 2;
  jokers: number;
  /** Runs measured: games for standard and duel, series for a series. */
  runs: number;
  /** Runs the human won. */
  wins: number;
  /** Series only: single games played and won inside the series. */
  games?: number;
  gameWins?: number;
  stalls: number;
}

export function measureLevel(level: JourneyLevel, star: Star, opts: HarnessOptions = {}): FormatCell {
  const runs = opts.games ?? DEFAULT_GAMES;
  const humanSteals = opts.humanSteals ?? DEFAULT_HUMAN_STEALS;
  const humanSkill = opts.humanSkill ?? DEFAULT_HUMAN_SKILL;
  const config = ruleSetForLevel(level, star)!;
  const difficulty = levelDifficulty(level, star);
  const format = formatAtStar(level, star, formatOf(level));
  const edge = bossEdgeFor(level, star);
  const playerIds = SIM_PLAYER_IDS.slice(0, level.opponents.length + 1);
  const human = playerIds[0];
  const setup = edge.jokers > 0 ? (s: GameState) => applyBossEdge(s, 1, edge) : undefined;
  const play = (seed: string) =>
    playGame({ config, seed, difficulty, humanSteals, humanSkill, stopAtFirstOut: true, playerIds, breakLoops: true, setup, powerUps: opts.powerUps });
  const cell: FormatCell = {
    level: level.id,
    title: level.title,
    kind: format.kind,
    star,
    players: playerIds.length,
    decks: config.deckCount,
    jokers: jokerCount(config),
    runs,
    wins: 0,
    stalls: 0,
  };
  if (format.kind !== "series") {
    for (let i = 0; i < runs; i++) {
      const r = play(`journey-${level.id}-${star}-${i}`);
      if (!r.finished) cell.stalls++;
      else if (r.humanWon) cell.wins++;
    }
    return cell;
  }
  cell.games = 0;
  cell.gameWins = 0;
  for (let i = 0; i < runs; i++) {
    let series = createSeries(playerIds, format.bestOf ?? 3);
    for (let g = 0; g < (format.bestOf ?? 3) && series.winner === null; g++) {
      const r = play(`journey-${level.id}-${star}-${i}-g${g}`);
      cell.games++;
      if (!r.finished) {
        cell.stalls++;
        break;
      }
      if (r.humanWon) cell.gameWins++;
      series = seriesReducer(series, { type: "gameFinished", finishedOrder: r.finishedOrder });
    }
    if (series.winner === human) cell.wins++;
  }
  return cell;
}

export function measureLevels(levels: readonly JourneyLevel[], opts: HarnessOptions = {}): FormatCell[] {
  const cells: FormatCell[] = [];
  for (const lv of levels) for (const star of opts.stars ?? STARS) cells.push(measureLevel(lv, star, opts));
  return cells;
}

/** The per-format table: one row per (level, star), with the chance of a player with no edge (1 / seats). */
export function formatFormatTable(cells: readonly FormatCell[]): string {
  const rows = [
    "level | format   | seats | decks | jokers | star | human wins | chance | series games won",
    "------|----------|-------|-------|--------|------|------------|--------|-----------------",
  ];
  for (const c of cells) {
    // What a player with no edge wins of one game; a series of equals has the same chance.
    const chance = 1 / c.players;
    const inner = c.games ? pct((c.gameWins ?? 0) / c.games) : "   -  ";
    rows.push(
      `${String(c.level).padStart(5)} | ${c.kind.padEnd(8)} | ${String(c.players).padStart(5)} | ${String(c.decks).padStart(5)} | ${String(c.jokers).padStart(6)} | ${String(c.star).padStart(4)} |     ${pct(c.wins / c.runs)} | ${pct(chance)} | ${inner}`,
    );
  }
  return rows.join("\n");
}
