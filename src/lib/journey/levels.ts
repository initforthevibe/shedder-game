import { AVATARS, JOURNEY_ONLY_AVATARS, characterName, type AvatarKey, type RenderableAvatarKey } from "@/lib/avatars";
import { buildRoomConfig, type RoomConfigInput } from "@/lib/game/config";
import type { Rank, RuleConfig } from "@/engine";
import type { JourneyFormat } from "./format";
import type { PowerTweak } from "./tiers";

/**
 * The eleven journey levels (The Stolen Deck): the ten of docs/superpowers/specs/2026-11-19-journey-and-rewards-design.md
 * with the Town Hall Jester added as level 10 and the king moved to level 11 (DEV-822, boss-cutscenes spec). Pure data.
 * A level is one game; you move on by winning it (or, on a level without a boss at star 1, by not
 * finishing last: `levelPassed` in pass.ts, DEV-713). Rulesets are built with the same helper as a
 * practice table (`buildRoomConfig`), so every level is a ruleset the engine already plays.
 */
export const LEVEL_COUNT = 11;

/** A journey opponent. `avatar` is always a key with a picture: an AVATARS key or a journey-only one (see BOT_AVATAR). */
export interface JourneyBot {
  /** Stable character id (a journey-only or legendary character has no AVATARS key of its own). */
  id: string;
  name: string;
  avatar: RenderableAvatarKey;
}

export interface JourneyLine {
  /** The bot's name, as shown with the line. */
  speaker: string;
  text: string;
}

export interface JourneyLevel {
  id: number;
  title: string;
  /** Key for the later backdrop and felt tint. */
  themeId: string;
  intro: JourneyLine;
  outro: JourneyLine;
  /**
   * 1 to 3 bots (`formatProblem` in format.ts checks the count against the format: a duel has
   * exactly 1). Every level on the road today is standard with exactly three.
   */
  opponents: readonly JourneyBot[];
  /**
   * The ruleset of star 1, always one deck. `ruleSetFor` (tiers.ts) derives stars 2 and 3 from it
   * and applies the format's deck count.
   */
  base: RuleConfig;
  /** How the level is played (DEV-714). Absent: standard, one deck (today's levels). */
  format?: JourneyFormat;
  /**
   * Ranks taken out of the deck (DEV-826: level 1, Grandma's special deck, plays without Aces at
   * every star). `ruleSetForLevel` applies it with `withoutRanks`. Absent: the full deck.
   */
  deck?: { without: Rank[] };
  /** The star 3 power change, for a level not in `STAR3_TWEAK` (tiers.ts). */
  star3?: PowerTweak;
  /** Short rules line for the road screen. */
  rulesLine: string;
  /** Names a boss, when there is one. */
  boss?: string;
}

/**
 * The picture of every journey bot that is not one of the first twelve characters (DEV-595: the art
 * is in, so these are the real keys, no stand-ins any more). R2-P2 and the three legendaries are
 * pickable characters (AVATARS); the two disco dancers and Commander Cosmo are journey-only pictures
 * (JOURNEY_ONLY_AVATARS), never in the picker. Within one level no picture repeats (a test checks it).
 */
export const BOT_AVATAR: Record<string, RenderableAvatarKey> = {
  "r2-p2": "r2p2",
  "commander-cosmo": "cosmo",
  "disco-dancer-1": "dancer1",
  "disco-dancer-2": "dancer2",
  "card-shark": "cardshark",
  "the-reaper": "reaper",
  "lord-shithead": "lordshithead",
  "the-jester": "jester",
  "incognito-king": "incognito",
  grandma: "grandma",
};

/** @deprecated the stand-ins are gone; kept as an alias of BOT_AVATAR for older imports. */
export const STAND_IN_AVATAR = BOT_AVATAR;

/** A bot that is one of the twelve characters. */
function character(key: AvatarKey): JourneyBot {
  return { id: key, name: characterName(key) ?? key, avatar: key };
}

/** A bot that is not one of the first twelve characters. */
function npc(id: string, name: string): JourneyBot {
  return { id, name, avatar: BOT_AVATAR[id] };
}

const OLD_FART = character("oldman");
const HIPPIE = character("granny");
const MARNIE = character("marnie");
const GLITTER = character("disco");
const TWEAKER = character("tweaker");
const BILL = character("sailor");
const GOBBLE = character("chicken");
const RIBBIT = character("frog");
const NECKBEARD = character("neckbeard");
const PUNK = character("punk");
const HARAMBE = character("gorilla");
const REAL_BIRD = character("dove");
const R2P2 = npc("r2-p2", "R2-P2");
const COSMO = npc("commander-cosmo", "Commander Cosmo");
const DANCER_1 = npc("disco-dancer-1", "Disco Dancer");
const DANCER_2 = npc("disco-dancer-2", "Disco Dancer");
const SHARK = npc("card-shark", "Card Shark");
const REAPER = npc("the-reaper", "The Reaper");
const GRANDMA = npc("grandma", "Grandma");
const INCOGNITO = npc("incognito-king", "Friendly Stranger");
const LORD = npc("lord-shithead", "Lord Shithead");
const JESTER = npc("the-jester", "The Jester");

type Ruleset = Pick<RoomConfigInput, "preset" | "powers" | "jokers" | "cards" | "prison">;

/** Journey tables have no turn timer (nobody is rushed on the road); every other timer is the practice default. */
function ruleset(r: Ruleset): RuleConfig {
  return buildRoomConfig({ ...r, turnSeconds: 0 });
}

/** The Standard powers: 2 reset, 5 mirror, 7 under, 10 burn. */
const STANDARD_POWERS = { reset: "2", mirror: "5", under: "7", burn: "10" } as const;
/** Advanced adds 8 skip, Q reverse, A nominate. */
const ADVANCED_POWERS = { ...STANDARD_POWERS, skip: "8", reverse: "Q", nominate: "A" } as const;

/**
 * Where the spec says "X on the N" for a power Standard already has elsewhere, the power MOVES (one
 * rank per power, one power per rank): level 4 puts Mirror on the 6 (the 5 is plain), level 6 puts
 * Burn on the 9 (the 10 is plain). Where Advanced already has the power (level 5 Reverse on the
 * Queen, level 7 Nominate on the Ace, level 9 "every power on") the base is Advanced as it is;
 * level 9 also turns on the Reverse on doubles house rule, the one power that is not a rank.
 */
/** Every boss fight (DEV-1002, owner 2026-11-29): a one-deck 1v1 against the boss alone. */
const DUEL: JourneyFormat = { kind: "duel", decks: 1 };

export const LEVELS: readonly JourneyLevel[] = [
  {
    id: 1,
    title: "Grandma's Kitchen",
    themeId: "kitchen",
    intro: { speaker: "Grandma", text: "Sit down, sweetie. House rules, and no peeking at my cards." },
    outro: { speaker: "Grandma", text: "Beginner's luck, sweetie. Have a cookie and go again." },
    opponents: [GRANDMA, MARNIE, INCOGNITO],
    base: ruleset({ preset: "basic" }),
    deck: { without: ["A"] },
    rulesLine: "Standard, no Aces",
  },
  {
    id: 2,
    title: "Festival Field",
    themeId: "festival",
    intro: { speaker: "Old Hippie", text: "Your grandma? Front row every summer, right by the speakers. Explains the hearing, man. Eights skip a turn!" },
    outro: { speaker: "Tweaker", text: "Whoa, you actually won. Did you see that? I saw that." },
    opponents: [HIPPIE, GLITTER, TWEAKER],
    base: ruleset({ preset: "basic", powers: { ...STANDARD_POWERS, skip: "8" }, jokers: 0 }),
    rulesLine: "Standard, plus Skip on the 8",
  },
  {
    id: 3,
    title: "Harbour Tavern",
    themeId: "tavern",
    intro: { speaker: "Barnacle Bill", text: "Grandma's stool is still at the bar, matey. Two jokers in the deck, mind them." },
    outro: { speaker: "Gobble Gobble", text: "Gobble gobble! Proper win. A flat cap just left a gold coin on the bar and slipped out. Next round's on him!" },
    opponents: [BILL, GOBBLE, RIBBIT],
    base: ruleset({ preset: "basic", powers: STANDARD_POWERS, jokers: 2 }),
    rulesLine: "Standard, plus 2 jokers",
  },
  {
    id: 4,
    title: "Basement LAN Party",
    themeId: "lan-party",
    intro: { speaker: "Captain Neckbeard", text: "Grandma held the high score here for years, m'lady. Mirror on the 6 is canon." },
    outro: { speaker: "Punk", text: "Fine. You won. Take these: a Joker Blocker and a Joker. Glitter loves her jokers. Might come in useful on your journey." },
    opponents: [NECKBEARD, PUNK, R2P2],
    base: ruleset({ preset: "basic", powers: { reset: "2", mirror: "6", under: "7", burn: "10" }, jokers: 0 }),
    rulesLine: "Standard, with the Mirror on the 6",
  },
  {
    id: 5,
    title: "Disco Inferno",
    themeId: "disco",
    intro: { speaker: "Glitter", text: "Your grandma owned this floor in '79. I'm only borrowing it. Queens turn the room." },
    outro: { speaker: "Glitter", text: "You out-danced me. The floor is yours, superstar." },
    // Boss fights are 1v1 (DEV-1002): only the boss sits at the table.
    opponents: [GLITTER],
    format: DUEL,
    base: ruleset({ preset: "sa", powers: ADVANCED_POWERS, jokers: 4 }),
    rulesLine: "Advanced rules, Reverse on the Queen, 4 jokers",
    boss: "Glitter",
  },
  {
    id: 6,
    title: "Zen Monastery",
    themeId: "monastery",
    intro: { speaker: "Harambe", text: "Grandma taught me this calm. I still lose to her. Breathe. Nine burns the pile." },
    outro: { speaker: "Harambe", text: "Your calm was stronger than my fists. Well played." },
    // Boss fights are 1v1 (DEV-1002): only the boss sits at the table.
    opponents: [HARAMBE],
    format: DUEL,
    base: ruleset({ preset: "basic", powers: { reset: "2", mirror: "5", under: "7", burn: "9" }, jokers: 2 }),
    rulesLine: "Standard, with Burn on the 9, plus 2 jokers",
    boss: "Harambe",
  },
  {
    id: 7,
    title: "Space Station",
    themeId: "space-station",
    intro: { speaker: "Commander Cosmo", text: "Grandma played the first zero-g card game up here. Houston, Aces name their target." },
    outro: { speaker: "Commander Cosmo", text: "Mission accomplished. You fly this ship now." },
    opponents: [COSMO, R2P2, REAL_BIRD],
    base: ruleset({ preset: "sa", powers: ADVANCED_POWERS, jokers: 2 }),
    rulesLine: "Advanced rules, Nominate on the Ace",
  },
  {
    id: 8,
    title: "Casino Back Room",
    themeId: "casino",
    intro: { speaker: "Card Shark", text: "Grandma got banned from my tables. Counting cards, they say. Four jokers tonight." },
    outro: { speaker: "Card Shark", text: "Lucky streak. Take the Shark's name and go." },
    // Boss fights are 1v1 (DEV-1002): only the boss sits at the table.
    opponents: [SHARK],
    format: DUEL,
    base: ruleset({ preset: "sa", powers: ADVANCED_POWERS, jokers: 4 }),
    rulesLine: "Advanced, with 4 jokers",
    boss: "Card Shark",
  },
  {
    id: 9,
    title: "Haunted Mansion",
    themeId: "mansion",
    intro: { speaker: "The Reaper", text: "Grandma played here every Friday. Never lost. Tonight every power is awake." },
    outro: { speaker: "The Reaper", text: "You beat death at cards. Come back any time." },
    // Boss fights are 1v1 (DEV-1002): only the boss sits at the table.
    opponents: [REAPER],
    format: DUEL,
    base: ruleset({ preset: "sa", powers: ADVANCED_POWERS, jokers: 2, prison: { reverseOnDoubles: true } }),
    rulesLine: "Advanced, every power on",
    boss: "The Reaper",
  },
  {
    id: 10,
    title: "Town Hall",
    themeId: "town-hall",
    intro: { speaker: "The Jester", text: "Grandma ran this Town Hall for a week once. Six jokers, hero, keep a straight face." },
    outro: { speaker: "The Jester", text: "Ha! The last laugh is yours. Take the royal seal, hero, and knock loud." },
    // Boss fights are 1v1 (DEV-1002): only the boss sits at the table.
    opponents: [JESTER],
    format: DUEL,
    base: ruleset({ preset: "sa", powers: ADVANCED_POWERS, jokers: 6 }),
    rulesLine: "Advanced, with 6 jokers",
    boss: "The Jester",
  },
  {
    id: 11,
    title: "The Golden Throne",
    themeId: "throne",
    intro: { speaker: "Lord Shithead", text: "Kneel, challenger. The throne has only the strictest rules." },
    outro: { speaker: "Lord Shithead", text: "Impossible! Nobody beats me but... wait. You play just like her." },
    // Boss fights are 1v1 (DEV-1002): only the boss sits at the table.
    opponents: [LORD],
    format: DUEL,
    base: ruleset({
      preset: "sa",
      powers: ADVANCED_POWERS,
      jokers: 4,
      prison: { tenOnLow: true, reverseOnDoubles: true },
    }),
    rulesLine: "Advanced, the strictest rules",
    boss: "Lord Shithead",
  },
];

export function levelById(id: number): JourneyLevel | null {
  return LEVELS.find((l) => l.id === id) ?? null;
}

/** Every picture a level uses must exist: the bot pictures are checked against this. */
export const AVATAR_KEYS: ReadonlySet<string> = new Set<string>([...AVATARS.map((a) => a.key), ...JOURNEY_ONLY_AVATARS]);
