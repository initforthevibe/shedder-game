import { advancedConfig, standardConfig, type RuleConfig } from "../src/engine/types";
import { jokerCount, powersOf } from "../src/engine/powers";
import { POWER_INFO } from "../src/lib/game/customRuleset";
import { PRISON_RULES, STEALING_RULE } from "./rules";

/**
 * Copy for the /variants page. The Standard and Advanced columns are READ from the engine presets
 * (`standardConfig`, `advancedConfig`), never typed by hand, so the page cannot drift from the game.
 */

export const POWER_ORDER = ["reset", "mirror", "under", "burn", "skip", "reverse", "nominate"] as const;

export interface PowerRow {
  power: (typeof POWER_ORDER)[number];
  name: string;
  does: string;
  /** Rank carrying the power in the preset, or null when the preset does not use it. */
  standard: string | null;
  advanced: string | null;
}

function rankOfPower(config: RuleConfig, power: (typeof POWER_ORDER)[number]): string | null {
  return powersOf(config)[power] ?? null;
}

export function powerRows(): PowerRow[] {
  const standard = standardConfig(1);
  const advanced = advancedConfig(1);
  return POWER_ORDER.map((power) => ({
    power,
    name: POWER_INFO[power].name,
    does: POWER_INFO[power].does,
    standard: rankOfPower(standard, power),
    advanced: rankOfPower(advanced, power),
  }));
}

export interface PresetSummary {
  jokers: number;
}

export function presetSummary(config: RuleConfig): PresetSummary {
  return {
    jokers: jokerCount(config),
  };
}

export const STANDARD_SUMMARY = presetSummary(standardConfig(1));
export const ADVANCED_SUMMARY = presetSummary(advancedConfig(1));

/**
 * House rules you can switch on, in the order the page and the markdown list them. Stealing comes first and
 * is NOT in `PRISON_RULES` (that list feeds the setup's prison keys), so it is added here.
 */
export const HOUSE_RULES: { title: string; body: string }[] = [
  STEALING_RULE,
  ...PRISON_RULES.filter((r) => r.digital).map(({ title, body }) => ({ title, body })),
];

export const JOKER_COUNTS = [0, 1, 2, 4, 6, 8] as const;

export const INTRO =
  "Shithead has no single official rulebook. Every table plays it a little differently, and the game goes by many names: Palace, Karma, Idiot (Idiota in Spanish-speaking countries), Zweeds pesten in Dutch, and sometimes Shed, after the family of shedding games where the aim is to get rid of your cards. This page lays out the common rule sets, what each special card does, and the house rules you can switch on, exactly as they work in the game at shithead.eu.";

export interface Faq {
  q: string;
  a: string;
}

export const FAQS: Faq[] = [
  {
    q: "Which Shithead rules should a beginner use?",
    a: "Standard: four special cards (2, 5, 7 and 10), no jokers, and the game greys out cards you cannot play. Add special cards in Custom, or load Advanced from the marketplace, once everyone knows the basics.",
  },
  {
    q: "How many jokers can a game have?",
    a: "Online you can play with 0, 1, 2, 4, 6 or 8 jokers. Standard uses none and the Advanced ruleset uses two. A joker makes the next player eat the pile unless they answer with a joker of their own.",
  },
  {
    q: "Can I choose which card has which power?",
    a: "Yes, in a custom ruleset. Each of the seven powers can sit on any rank, one power per rank, or be switched off. Plain cards are compared by value, with the 2 lowest and the ace highest.",
  },
  {
    q: "What is the difference between Beginner and Expert tables?",
    a: "On a Beginner table cards you cannot legally play are greyed out. On an Expert table any card can be played, and a card that cannot beat the pile makes you pick up the whole pile.",
  },
  {
    q: "Can I play my own house rules online?",
    a: "Yes. Build a custom ruleset, save it, use it for a private room or a league, and publish it to the marketplace so others can copy it. Stealing is a house rule you can switch on for any table.",
  },
  {
    q: "How many people can play?",
    a: "Two to four players share one deck. Four players is the most the online game seats.",
  },
];
