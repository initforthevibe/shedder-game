import type { AchievementId } from "./evaluate";

/**
 * The picture of each achievement: `public/badges/<file>.webp`, 256px, transparent corners (DEV-596).
 * The ten original ids are their own file names; the journey ones map to journey<Name> (DEV-595).
 */
const BADGE_FILE: Record<AchievementId, string> = {
  profileComplete: "profileComplete",
  firstGame: "firstGame",
  firstWin: "firstWin",
  regular: "regular",
  tenWins: "tenWins",
  winStreak3: "winStreak3",
  dayStreak3: "dayStreak3",
  monthWin: "monthWin",
  shitheadOfMonth: "shitheadOfMonth",
  inviteFriends: "inviteFriends",
  firstSteps: "journeyFirstSteps",
  halfway: "journeyHalfway",
  roadsEnd: "journeyRoadsEnd",
  hardMode: "journeyHardMode",
  perfectionist: "journeyPerfectionist",
  goldStandard: "journeyGoldStandard",
};

/** Every badge file name, for the test that matches them against public/badges. */
export const BADGE_FILES: readonly string[] = Object.values(BADGE_FILE);

/** The badge image path for an achievement id, or null for an id without a badge (own-property lookup). */
export function badgeSrc(id: string): string | null {
  return Object.prototype.hasOwnProperty.call(BADGE_FILE, id) ? `/badges/${BADGE_FILE[id as AchievementId]}.webp` : null;
}
