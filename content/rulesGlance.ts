import { advancedConfig, standardConfig, type RuleConfig } from "../src/engine/types";
import { buildDeck } from "../src/engine/deck";
import { jokerCount, powersOf } from "../src/engine/powers";
import { CARD_RULES, DECK_LIMITS, type CardRule } from "./rules";

/**
 * Copy and derived facts for the top of /rules (lead, names, "Rules at a glance", player counts).
 * Which card has which power, the deck size and the deal are READ from the engine (`standardConfig`,
 * `advancedConfig`, `powersOf`, `jokerCount`, `buildDeck`), so they cannot drift from the game. The
 * wording restates rules already in content/rules.ts; none of it adds or changes a rule.
 */

/** The direct answer under the H1: the first sentence says what the game is and how you win. */
export const RULES_LEAD =
  "Shithead is a card game for 2 to 4 players with one deck, and you win by being the first player to get rid of all your cards: the last player still holding cards is the Shithead.";

/** The three-step gist after the lead. */
export const RULES_STEPS: { title: string; body: string }[] = [
  {
    title: "Deal and swap",
    body: "Everyone gets nine cards: three face-down Mystery Cards, three face-up Table Top Cards and three Hole Cards in hand. Swap hole and table-top cards if you like, then the lowest card starts.",
  },
  {
    title: "Play equal or higher, or pick up",
    body: "On your turn, play cards of one value equal to or higher than the top of the pile, or a wild card. Can't or won't? Pick up the whole pile.",
  },
  {
    title: "Empty your cards",
    body: "Play your hole cards, then your table-top cards, then your mystery cards. First out wins, and the last player holding cards is the Shithead.",
  },
];

/** Names the owner confirmed. Shown as a plain line near the top and in llms-full.txt. */
export const NAMES_LINE =
  "Shithead is also known as Palace, Karma, Idiot (Idiota in Spanish-speaking countries) and Shed, and as Zweeds pesten in Dutch.";

/** One special card at a glance, with its rank read from a preset. */
export interface GlanceCard {
  rank: string;
  name: string;
  effect: string;
}

function cardRuleFor(rank: string): CardRule {
  const rule = CARD_RULES.find((c) => c.rank === rank);
  if (!rule) throw new Error(`No rules text for rank ${rank}`);
  return rule;
}

/** The special cards of a preset: which rank carries which power comes from the engine, the text from CARD_RULES. */
export function specialCardsOf(config: RuleConfig): GlanceCard[] {
  const ranks = Object.values(powersOf(config)).filter((r): r is NonNullable<typeof r> => r != null);
  const cards = ranks.map((rank) => cardRuleFor(rank));
  if (jokerCount(config) > 0) cards.push(cardRuleFor("JOKER"));
  return cards.map((c) => ({ rank: c.rank === "JOKER" ? "Joker" : c.rank, name: c.name, effect: c.effect }));
}

export interface GlancePreset {
  label: string;
  cards: GlanceCard[];
  jokers: number;
}

export function glancePresets(): GlancePreset[] {
  return [
    { label: "Standard", config: standardConfig(1) },
    { label: "Advanced", config: advancedConfig(1) },
  ].map(({ label, config }) => ({ label, cards: specialCardsOf(config), jokers: jokerCount(config) }));
}

/** Cards dealt to each player: three Mystery, three Table Top, three Hole (SETUP_STEPS). */
export const CARDS_PER_PLAYER = 9;

export interface PlayerCountRow {
  players: number;
  dealt: number;
  drawPileStandard: number;
  drawPileAdvanced: number;
}

/** The deal at each table size, from the real deck: 52 cards plus the preset's jokers, nine dealt to each player. */
export function playerCountRows(): PlayerCountRow[] {
  const standard = buildDeck(standardConfig(1)).length;
  const advanced = buildDeck(advancedConfig(1)).length;
  return [2, 3, 4].map((players) => ({
    players,
    dealt: players * CARDS_PER_PLAYER,
    drawPileStandard: standard - players * CARDS_PER_PLAYER,
    drawPileAdvanced: advanced - players * CARDS_PER_PLAYER,
  }));
}

export const PLAYER_COUNT_INTRO = `${DECK_LIMITS.body} The rules are the same at every table size: no card and no turn works differently because of the number of players.`;

/** What does change with the number of players (read from the engine: the deal and the turn order). */
export const PLAYER_COUNT_NOTES: string[] = [
  "Everyone is dealt the same nine cards, so a bigger table only means a smaller draw pile.",
  "Play goes round the table clockwise, and a Queen flips it the other way (Advanced).",
  "With two players, or when only two are left in the game, the other player is the only one a Skip or a Reverse can land on: a Skip passes them and the turn comes back to you, and a Reverse leaves the same opponent next.",
  "Four players is the most one deck seats, and rooms online never seat more.",
];

/** The "Rules at a glance" rows (term, answer). Each restates a rule from the chapters below. */
export const GLANCE_ROWS: { term: string; body: string }[] = [
  { term: "Players", body: "2 to 4, one deck of cards." },
  {
    term: "The deal",
    body: "Nine cards each: three face-down Mystery Cards, three face-up Table Top Cards on top of them and three Hole Cards in your hand. Before play starts you may swap hole cards and table-top cards.",
  },
  {
    term: "Who starts",
    body: "The lowest card in anyone's hole cards goes first, usually a 3. On a tie the suit decides, low to high: Clubs, Diamonds, Hearts, Spades. Play begins clockwise.",
  },
  {
    term: "Card order",
    body: "From the 3 (lowest) up to the Ace (highest). The 2, 5, 7 and 10 are special in both Standard and Advanced.",
  },
  {
    term: "A turn",
    body: "Play one or more cards of a single value, equal to or higher than the top of the pile, or a wild card (2, 5, 10, Joker). Then draw back up to 3 hole cards while the draw pile lasts.",
  },
  { term: "Can't play", body: "Pick up the entire pile and the turn passes." },
  {
    term: "Four of a kind",
    body: "Four cards of the same value on top of the pile burn it, whether played at once or stacked across turns. The burner goes again, and the burn overrides the cards' own powers.",
  },
  {
    term: "Playing order",
    body: "Hole cards first, then table-top cards, then mystery cards, which you flip blind. A mystery card that doesn't beat the pile makes you pick up the pile including that card.",
  },
  {
    term: "Going out",
    body: "Play your last card and you are out. First out wins and takes the most league points (4, then 2, then 1).",
  },
  { term: "Who loses", body: "The last player still holding cards is the Shithead." },
];

/** Related pages for the block at the bottom of /rules. */
export const RULES_RELATED: { href: string; label: string; body: string }[] = [
  { href: "/variants", label: "Variants and house rules", body: "Standard, Advanced and custom rule sets compared, with every house rule you can switch on." },
  { href: "/practice", label: "Practice against bots", body: "Play a full round on your own, with no sign-in and no download." },
  { href: "/leagues", label: "Leagues and leaderboards", body: "Keep the score with your crew across games." },
  { href: "/journey", label: "The Stolen Deck", body: "Eleven levels against the bots to test the rules (free account)." },
];
