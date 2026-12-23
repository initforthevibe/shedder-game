import { monthAwards, type MonthAward, type PoolResult } from "./months";
import { INVITE_GOAL } from "./invites";
import { dayStreak, dayStreakReachedAt, inPlayOrder, winStreak, winStreakReachedAt, type Streak } from "./streaks";
import { levelProgress, xpForGame, type LevelProgress } from "./xp";
import { fullyCompleted, bestStarOf, type JourneyProgress } from "@/lib/journey/progress";
import { LEVEL_COUNT } from "@/lib/journey/levels";

export type AchievementId =
  | "profileComplete"
  | "firstGame"
  | "firstWin"
  | "regular"
  | "tenWins"
  | "winStreak3"
  | "dayStreak3"
  | "monthWin"
  | "shitheadOfMonth"
  | "inviteFriends"
  | "firstSteps"
  | "halfway"
  | "roadsEnd"
  | "hardMode"
  | "perfectionist"
  | "goldStandard";

/**
 * The account's journey progress as the badges need it (DEV-595). The times come from the stored rows
 * and only date the badges (`earnedAt`); a missing time leaves it null.
 */
export interface JourneyFacts {
  progress: JourneyProgress;
  /** When each level was first beaten (ISO), by level. */
  firstWonAt?: Record<number, string>;
  /** When each level's star last went up (ISO), by level. */
  updatedAt?: Record<number, string>;
}

export interface Achievement {
  id: AchievementId;
  name: string;
  description: string;
  earned: boolean;
  /** Progress toward a counted goal; null for yes/no ones. `current` is capped at `target`. */
  progress: { current: number; target: number } | null;
  /** How many times it was earned, for the monthly titles. */
  count: number;
  /**
   * When it was (last) earned, an ISO instant; null while not earned, or when the moment is unknown.
   * The finish time of the game that crossed the threshold; for a monthly title the first instant of
   * the month after the latest title month; for "Fully dressed" the profile's `onboarded_at`.
   */
  earnedAt: string | null;
}

export interface ProfileFacts {
  /** The stored avatar is one of the twelve characters. */
  avatarPicked: boolean;
  /** profiles.onboarded_at is set. */
  onboarded: boolean;
  /** profiles.onboarded_at (ISO): the moment "Fully dressed" counts from. */
  onboardedAt?: string | null;
}

export interface AchievementsData {
  games: number;
  wins: number;
  shitheadCount: number;
  xp: number;
  level: LevelProgress;
  winStreak: Streak;
  dayStreak: Streak;
  awards: MonthAward[];
  achievements: Achievement[];
}

export const REGULAR_GAMES = 25;
export const WINS_GOAL = 10;

function counted(
  id: AchievementId,
  name: string,
  description: string,
  value: number,
  target: number,
  earnedAt: string | null = null,
): Achievement {
  return {
    id,
    name,
    description,
    earned: value >= target,
    progress: { current: Math.min(value, target), target },
    count: value >= target ? 1 : 0,
    earnedAt: value >= target ? earnedAt : null,
  };
}

/** The first instant (UTC, a stable stand-in for the Amsterdam month end) after a "YYYY-MM" month. */
export function monthEndInstant(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 1)).toISOString();
}

/** The earned achievements, newest first (`earnedAt`), a missing time last, ties by id; at most `n`. */
export function mostRecent(achievements: readonly Achievement[], n: number): Achievement[] {
  return achievements
    .filter((a) => a.earned)
    .sort((a, b) => {
      if (a.earnedAt !== b.earnedAt) {
        if (a.earnedAt === null) return 1;
        if (b.earnedAt === null) return -1;
        const t = new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime();
        if (t !== 0) return t;
      }
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    })
    .slice(0, Math.max(0, n));
}

/**
 * Everything the profile shows, derived from `pool` (the player's finished games plus the other
 * players' rows in those games). Pure and deterministic for a given `now`.
 */
export function buildAchievements(
  pool: readonly PoolResult[],
  meId: string,
  profile: ProfileFacts,
  now: Date,
  /** Invitees who finished onboarding and played a game (countQualifiedInvitees). DEV-571. */
  qualifiedInvitees = 0,
  /** When the invite goal was reached (`reachedAt` of countQualifiedInvitees), for the earned time. */
  inviteReachedAt: string | null = null,
  /**
   * The journey badges (DEV-595). Left out, the six journey achievements are not in the list at all
   * (so old callers and old tests see the same ten); given, even as an empty map, all six appear.
   */
  journey?: JourneyFacts,
): AchievementsData {
  const mine = pool.filter((r) => r.profileId === meId);
  const games = mine.length;
  const wins = mine.filter((r) => r.position === 1).length;
  const shitheadCount = mine.filter((r) => r.wasShithead).length;
  const xp = mine.reduce((sum, r) => sum + xpForGame(r.points), 0);

  const asStreakGames = mine.map((r) => ({ gameId: r.gameId, position: r.position, finishedAt: r.finishedAt }));
  const wins$ = winStreak(asStreakGames);
  const days$ = dayStreak(asStreakGames, now);
  const awards = monthAwards(pool, meId, now);
  const monthWins = awards.filter((a) => a.kind === "monthWin").length;
  const shitheadMonths = awards.filter((a) => a.kind === "shitheadOfMonth").length;

  const playOrder = inPlayOrder(asStreakGames);
  const nthFinish = (n: number, pick: (g: (typeof playOrder)[number]) => boolean): string | null =>
    playOrder.filter(pick)[n - 1]?.finishedAt ?? null;
  const latestAward = (kind: MonthAward["kind"]): string | null => {
    const months = awards.filter((a) => a.kind === kind).map((a) => a.month).sort();
    const last = months[months.length - 1];
    return last ? monthEndInstant(last) : null;
  };
  const dressed = profile.avatarPicked && profile.onboarded;

  const achievements: Achievement[] = [
    {
      id: "profileComplete",
      name: "Fully dressed",
      description: "Pick your character and finish the welcome steps.",
      earned: profile.avatarPicked && profile.onboarded,
      progress: { current: Number(profile.avatarPicked) + Number(profile.onboarded), target: 2 },
      count: dressed ? 1 : 0,
      earnedAt: dressed ? (profile.onboardedAt ?? null) : null,
    },
    counted("firstGame", "Dealt in", "Finish your first game.", games, 1, nthFinish(1, () => true)),
    counted("firstWin", "First blood", "Win a game.", wins, 1, nthFinish(1, (g) => g.position === 1)),
    counted("regular", "Regular", `Finish ${REGULAR_GAMES} games.`, games, REGULAR_GAMES, nthFinish(REGULAR_GAMES, () => true)),
    counted("tenWins", "Ten wins", `Win ${WINS_GOAL} games.`, wins, WINS_GOAL, nthFinish(WINS_GOAL, (g) => g.position === 1)),
    counted("winStreak3", "Hot streak", "Win 3 games in a row.", wins$.best, 3, winStreakReachedAt(asStreakGames, 3)),
    counted("dayStreak3", "Back again", "Play on 3 days in a row.", days$.best, 3, dayStreakReachedAt(asStreakGames, 3)),
    {
      id: "monthWin",
      name: "Winner of the month",
      description: "Finish a month on top of your table crowd (5 games or more).",
      earned: monthWins > 0,
      progress: null,
      count: monthWins,
      earnedAt: monthWins > 0 ? latestAward("monthWin") : null,
    },
    {
      id: "shitheadOfMonth",
      name: "Shithead of the month",
      description: "Be the one who ate the most shithead finishes in a month (2 or more).",
      earned: shitheadMonths > 0,
      progress: null,
      count: shitheadMonths,
      earnedAt: shitheadMonths > 0 ? latestAward("shitheadOfMonth") : null,
    },
    counted(
      "inviteFriends",
      "Invite 2 friends",
      `Bring ${INVITE_GOAL} friends to the table: they sign up, finish the welcome steps and play a game.`,
      qualifiedInvitees,
      INVITE_GOAL,
      inviteReachedAt,
    ),
    ...(journey ? journeyAchievements(journey) : []),
  ];

  return {
    games,
    wins,
    shitheadCount,
    xp,
    level: levelProgress(xp),
    winStreak: wins$,
    dayStreak: days$,
    awards,
    achievements,
  };
}

const latest = (times: (string | undefined)[]): string | null => {
  const ok = times.filter((t): t is string => typeof t === "string").sort();
  return ok.length > 0 ? ok[ok.length - 1] : null;
};
const earliest = (times: (string | undefined)[]): string | null => {
  const ok = times.filter((t): t is string => typeof t === "string").sort();
  return ok.length > 0 ? ok[0] : null;
};

/**
 * The six journey badges, derived from the stored progress like the legendary characters
 * (`unlockedRewards` in src/lib/journey/progress.ts has the same rules). `earnedAt` is the first win
 * of the level for a level badge, and for a star badge the first time a level's star went up that far
 * (approximated by the row's last raise), or the last of the ten for Gold standard.
 */
export function journeyAchievements({ progress, firstWonAt = {}, updatedAt = {} }: JourneyFacts): Achievement[] {
  const levels = Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1);
  const withStar = (min: number) => levels.filter((l) => bestStarOf(progress, l) >= min);
  const beat = (level: number) => bestStarOf(progress, level) >= 1;
  const complete = fullyCompleted(progress);
  const one = (id: AchievementId, name: string, description: string, earned: boolean, earnedAt: string | null): Achievement => ({
    id,
    name,
    description,
    earned,
    progress: null,
    count: earned ? 1 : 0,
    earnedAt: earned ? earnedAt : null,
  });
  return [
    one("firstSteps", "First steps", "Beat level 1 of the Journey.", beat(1), firstWonAt[1] ?? null),
    one("halfway", "Halfway there", "Beat level 5 of the Journey.", beat(5), firstWonAt[5] ?? null),
    one("roadsEnd", "Road's end", "Beat level 11 of the Journey.", beat(LEVEL_COUNT), firstWonAt[LEVEL_COUNT] ?? null),
    one("hardMode", "Hard mode", "Earn at least 2 stars on a table.", withStar(2).length > 0, earliest(withStar(2).map((l) => updatedAt[l]))),
    one("perfectionist", "Perfectionist", "Win a table without using a Trick.", withStar(3).length > 0, earliest(withStar(3).map((l) => updatedAt[l]))),
    one("goldStandard", "Gold standard", "Earn all 15 stars and beat all six bosses.", complete, complete ? latest(levels.map((l) => updatedAt[l])) : null),
  ];
}
