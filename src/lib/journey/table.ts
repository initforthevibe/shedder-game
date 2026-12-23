import { available, countsFor, equip, KINDS, type Trick } from "./tricks";
import type { RuleConfig } from "@/engine";
import { STARTER_AVATARS } from "@/lib/avatars";
import { PRACTICE_BOT_IDS, PRACTICE_YOU_ID, type PracticeSeat } from "@/lib/game/practiceBots";
import { bossEdgeFor, formatAtStar, type BossEdge } from "./bossEdge";
import { levelDifficulty, STARS, type BotDifficulty, type Star } from "./difficulty";
import { formatOf, formatProblem, type JourneyFormat } from "./format";
import { levelById, type JourneyLevel } from "./levels";
import { powerUpsAllowed, startJokerOffered, ZERO_POWER_UPS, type PowerUpCounts } from "./powerUps";
import { ruleSetForLevel } from "./tiers";

/**
 * Everything a practice game needs to play one journey level: the seats (you plus 1 to 3 bots), the
 * ruleset and the bot dials. The seats follow the practice convention (you on seat 0 as "you", the
 * opponents on `bot-1`.. in order, the ids belong to the seat); who starts is the engine's usual
 * rule (the lowest plain card), not a seat order.
 */
export interface JourneyTable {
  /** Absent on saves made before the boss rebalance. */
  balanceVersion?: 2;
  level: JourneyLevel;
  star: Star;
  /** The level's format (DEV-714): standard, duel or series, and the deck count. */
  format: JourneyFormat;
  seats: PracticeSeat[];
  config: RuleConfig;
  difficulty: BotDifficulty;
  /** A boss duel's open advantage (DEV-1002); `NO_EDGE` elsewhere. The boss sits on seat 1. */
  edge: BossEdge;
  /** The power-ups the player brings into this game (DEV-1165); zeros where none are allowed. */
  brought: PowerUpCounts;
  /** Absent on legacy consumable saves. */
  equipped?: Trick[];
}

/** What may really be brought: nothing at level 5 star 3, no Starting Joker where the deck has no jokers. */
function broughtFor(level: JourneyLevel, star: Star, wanted: PowerUpCounts | undefined): PowerUpCounts {
  if (!wanted || !powerUpsAllowed(level.id, star)) return { ...ZERO_POWER_UPS };
  return { ...wanted, startJokers: startJokerOffered(level, star) ? wanted.startJokers : 0 };
}

type Rand = () => number;

/**
 * Builds the table for a level and star. The level's opponents (1 to 3) sit on the first bot seats in a
 * random order (the injectable `random`); you wear `youAvatar` (a signed-in player's own picture: a
 * character key or an uploaded photo, even when an opponent wears the same character), or a random character that none of
 * the opponents wears. Null for a level or star that does not exist. Pure.
 */
export function journeyTable(
  levelId: number,
  star: number,
  random: Rand = Math.random,
  options: { youAvatar?: string; brought?: PowerUpCounts; equipped?: Trick[] } = {},
): JourneyTable | null {
  const level = levelById(levelId);
  if (!level) return null;
  return journeyTableFor(level, star, random, options);
}

/** The same for a level object (DEV-714: also levels that are not on the road). Null for a bad star or format. */
export function journeyTableFor(
  level: JourneyLevel,
  star: number,
  random: Rand = Math.random,
  options: { youAvatar?: string; brought?: PowerUpCounts; equipped?: Trick[] } = {},
): JourneyTable | null {
  if (!(STARS as readonly number[]).includes(star)) return null;
  if (formatProblem(level) !== null) return null;
  const s = star as Star;
  const config = ruleSetForLevel(level, s);
  if (!config) return null;

  const order = [...level.opponents];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  const worn = new Set<string>(order.map((b) => b.avatar));
  const free = STARTER_AVATARS.map((a) => a.key).filter((k) => !worn.has(k));
  const youAvatar = options.youAvatar ?? free[Math.floor(random() * free.length)];

  const equipped = options.equipped && equip(options.equipped, available(level, KINDS));
  const seats: PracticeSeat[] = [
    { profile_id: PRACTICE_YOU_ID, display_name: "You", avatar: youAvatar },
    ...order.map((bot, i) => ({ profile_id: PRACTICE_BOT_IDS[i], display_name: bot.name, avatar: bot.avatar })),
  ];
  return {
    balanceVersion: 2,
    level,
    star: s,
    format: formatAtStar(level, s, formatOf(level)),
    seats,
    config,
    difficulty: levelDifficulty(level, s),
    edge: bossEdgeFor(level, s),
    equipped,
    brought: equipped ? countsFor(equipped) : broughtFor(level, s, options.brought),
  };
}
