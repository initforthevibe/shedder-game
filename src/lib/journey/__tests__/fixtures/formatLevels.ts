import { buildRoomConfig } from "@/lib/game/config";
import { characterName, type AvatarKey } from "@/lib/avatars";
import type { JourneyBot, JourneyLevel } from "../../levels";

/**
 * Example levels for the new formats (DEV-714). TEST DATA ONLY: they are not on the road (LEVELS),
 * and the real levels 11 to 14 ship later with their own art and characters. Shaped after the plan's
 * Birdhouse levels (spec section 3): a duel, a double-deck table and a boss series.
 */
function bot(key: AvatarKey): JourneyBot {
  return { id: key, name: characterName(key) ?? key, avatar: key };
}

const ADVANCED_POWERS = { reset: "2", mirror: "5", under: "7", burn: "10", skip: "8", reverse: "Q", nominate: "A" } as const;

/** A duel: 1v1, two decks and 6 jokers (the stress case of the engine check). */
export const DUEL_LEVEL: JourneyLevel = {
  id: 12,
  title: "Surveillance Room (test)",
  themeId: "test-duel",
  intro: { speaker: "Real Bird", text: "Just you and me. Two decks, six jokers." },
  outro: { speaker: "Real Bird", text: "You read me like a book." },
  opponents: [bot("dove")],
  base: buildRoomConfig({ preset: "sa", powers: ADVANCED_POWERS, jokers: 6, turnSeconds: 0 }),
  rulesLine: "Duel, two decks, 6 jokers",
  format: { kind: "duel", decks: 2 },
  star3: { remove: "mirror" },
};

/** A standard table with two decks and 4 jokers, three bots. */
export const DOUBLE_DECK_LEVEL: JourneyLevel = {
  id: 13,
  title: "The Server Roost (test)",
  themeId: "test-double-deck",
  intro: { speaker: "Gobble Gobble", text: "Two decks on the table. Count your cards." },
  outro: { speaker: "Gobble Gobble", text: "That was a big deck. Well played." },
  opponents: [bot("chicken"), bot("frog"), bot("punk")],
  base: buildRoomConfig({ preset: "sa", powers: ADVANCED_POWERS, jokers: 4, turnSeconds: 0 }),
  rulesLine: "Advanced, two decks, 4 jokers",
  format: { kind: "standard", decks: 2 },
  star3: { remove: "mirror" },
};

/** A boss series: 1v1, two decks, 6 jokers, best of 3. */
export const SERIES_LEVEL: JourneyLevel = {
  id: 14,
  title: "The Director's Office (test)",
  themeId: "test-series",
  intro: { speaker: "Harambe", text: "Best of three. Nobody leaves early." },
  outro: { speaker: "Harambe", text: "Two games to you. The office is yours." },
  opponents: [bot("gorilla")],
  base: buildRoomConfig({ preset: "sa", powers: ADVANCED_POWERS, jokers: 6, turnSeconds: 0 }),
  rulesLine: "Best of 3, 1v1, two decks, 6 jokers",
  boss: "Harambe",
  format: { kind: "series", decks: 2, bestOf: 3 },
  star3: { remove: "mirror" },
};

export const FORMAT_LEVELS: readonly JourneyLevel[] = [DUEL_LEVEL, DOUBLE_DECK_LEVEL, SERIES_LEVEL];
