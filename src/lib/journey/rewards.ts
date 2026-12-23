import { JOURNEY_BADGES, LEGENDARY_REWARDS, MYTHIC_REWARD, unlockedRewards, type JourneyProgress, type JourneyRewardId } from "./progress";

/**
 * How the journey rewards look on the result screen (DEV-594). The character pictures are plain image
 * paths on purpose: the avatar picker does not list these characters yet, so nothing here claims
 * they can be chosen as a profile picture.
 */
export interface RewardInfo {
  id: JourneyRewardId;
  name: string;
  /** How it was earned, one line. */
  line: string;
  image: string;
  kind: "badge" | "legendary" | "mythic";
}

export const REWARD_INFO: Record<JourneyRewardId, RewardInfo> = {
  "journey-first-steps": { id: "journey-first-steps", name: "First steps", line: "You cleared level 1.", image: "/badges/journeyFirstSteps.webp", kind: "badge" },
  "journey-halfway-there": { id: "journey-halfway-there", name: "Halfway there", line: "You beat level 5.", image: "/badges/journeyHalfway.webp", kind: "badge" },
  "journey-roads-end": { id: "journey-roads-end", name: "Road's end", line: "You beat level 11.", image: "/badges/journeyRoadsEnd.webp", kind: "badge" },
  "journey-hard-mode": { id: "journey-hard-mode", name: "Hard mode", line: "You earned at least two stars on a table.", image: "/badges/journeyHardMode.webp", kind: "badge" },
  "journey-perfectionist": { id: "journey-perfectionist", name: "Perfectionist", line: "You won a table without using a Trick.", image: "/badges/journeyPerfectionist.webp", kind: "badge" },
  "journey-gold-standard": { id: "journey-gold-standard", name: "Gold standard", line: "All 15 stars and six bosses beaten.", image: "/badges/journeyGoldStandard.webp", kind: "badge" },
  "legendary-card-shark": { id: "legendary-card-shark", name: "Card Shark", line: "You beat the Casino Back Room.", image: "/avatars/cardshark.webp", kind: "legendary" },
  "legendary-the-reaper": { id: "legendary-the-reaper", name: "The Reaper", line: "You beat the Haunted Mansion.", image: "/avatars/reaper.webp", kind: "legendary" },
  "legendary-lord-shithead": { id: "legendary-lord-shithead", name: "Lord Shithead", line: "You beat the Golden Throne.", image: "/avatars/lordshithead.webp", kind: "legendary" },
  "mythic-golden-goose": { id: "mythic-golden-goose", name: "The Golden Goose", line: "All 15 stars and six bosses beaten.", image: "/avatars/goose.webp", kind: "mythic" },
};

export const ALL_REWARD_IDS: readonly JourneyRewardId[] = [
  ...JOURNEY_BADGES,
  ...LEGENDARY_REWARDS.map((r) => r.id),
  MYTHIC_REWARD,
];

export const SEEN_STORAGE_KEY = "shithead.journey.seen";

/** The reward ids already shown on this device. Never throws; unknown ids and garbage are dropped. */
export function parseSeen(raw: unknown): Set<JourneyRewardId> {
  try {
    const value: unknown = typeof raw === "string" ? JSON.parse(raw) : raw;
    const wrapped = value && typeof value === "object" ? (value as { seen?: unknown }).seen : undefined;
    const list: unknown[] = Array.isArray(value) ? value : Array.isArray(wrapped) ? wrapped : [];
    const known = new Set<string>(ALL_REWARD_IDS);
    return new Set(list.filter((id): id is JourneyRewardId => typeof id === "string" && known.has(id)));
  } catch {
    return new Set();
  }
}

export function serializeSeen(seen: ReadonlySet<string>): string {
  return JSON.stringify({ v: 1, seen: [...seen].sort() });
}

/**
 * The rewards a win newly satisfies that this device has not shown yet: unlocked after the win, not
 * before it, and not in `seen`. Ladder order.
 */
export function rewardsToReveal(before: JourneyProgress, after: JourneyProgress, seen: ReadonlySet<string>): JourneyRewardId[] {
  const had = new Set<string>(unlockedRewards(before));
  return unlockedRewards(after).filter((id) => !had.has(id) && !seen.has(id));
}
