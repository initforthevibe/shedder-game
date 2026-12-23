import type { Rank } from "../src/engine/types";

export interface CardRule {
  rank: Rank;
  card: string; // display label
  name: string;
  variant: "core" | "sa";
  color: string;
  emoji: string;
  effect: string;
  playsOn: string;
  details: string[];
}

export interface SetupStep {
  title: string;
  description: string;
}

export interface Rule {
  title: string;
  body: string;
}

export interface CardType {
  name: string;
  icon: string;
  color: string;
  description: string;
}

export interface PrisonRule extends Rule {
  digital: boolean; // true = exists as a toggle in the online game
}

export interface QuickRefRow {
  card: string;
  name: string;
  effect: string;
  playsOn: string;
  variant: "core" | "sa" | "";
}

export const CARD_RULES: CardRule[] = [
  {
    rank: "2",
    card: "2",
    name: "Reset",
    variant: "core",
    color: "#FFE034",
    emoji: "🔄",
    effect: "Resets the pile. The next player can play any card.",
    playsOn: "Anything",
    details: [],
  },
  {
    rank: "5",
    card: "5",
    name: "Mirror",
    variant: "core",
    color: "#A78BFA",
    emoji: "🪞",
    effect: "Copies the card beneath it. The pile counts as whatever the 5 is sitting on.",
    playsOn: "Anything",
    details: [
      "A 5 on a 7 keeps the under-7 curse alive for the next player.",
      "A 5 never re-triggers one-shot effects — no double skips, no bonus burns.",
      "A 5 on an empty pile? Next player plays anything.",
    ],
  },
  {
    rank: "7",
    card: "7",
    name: "Lower-than",
    variant: "core",
    color: "#34D399",
    emoji: "⬇️",
    effect: "The next player must play LOWER than 7 — or a wild card.",
    playsOn: "Anything equal or lower",
    details: [
      "An 8 is NOT an escape. It's higher than 7. Suffer.",
      "Once someone answers legally, normal play resumes from that card.",
    ],
  },
  {
    rank: "10",
    card: "10",
    name: "Burn",
    variant: "core",
    color: "#E8372A",
    emoji: "🔥",
    effect: "Burns the entire pile out of the game. You go again.",
    playsOn: "Anything",
    details: [
      "Finishing on a 10 is allowed — go out in flames.",
      "Plays on a 7 too. With the Tens go low house rule it is not allowed on a 7, or on a 10 or anything higher than a 9.",
    ],
  },
  {
    rank: "8",
    card: "8",
    name: "Skip",
    variant: "sa",
    color: "#F472B6",
    emoji: "⏭️",
    effect: "Skips the next player. Play two, skip two. Three skips three.",
    playsOn: "Anything equal or lower",
    details: ["Four 8s? That's a four-of-a-kind BURN, not a skip. Maximum skip is 3."],
  },
  {
    rank: "Q",
    card: "Q",
    name: "Reverse",
    variant: "sa",
    color: "#60A5FA",
    emoji: "🔃",
    effect: "Flips the direction of play. Two Queens cancel out, three flip it again.",
    playsOn: "Anything equal or lower",
    details: ["Four Queens burn the pile — and nobody turns around."],
  },
  {
    rank: "A",
    card: "A",
    name: "Nominate",
    variant: "sa",
    color: "#FB923C",
    emoji: "👉",
    effect:
      "Point at ANY player. They must answer with a 2, 5, Ace, or Joker — or eat the whole pile.",
    playsOn: "Anything equal or lower",
    details: [
      "Play continues from whoever you pointed at.",
      "Answering with an Ace? They point at the next victim. Chains are legal and encouraged.",
      "Two or three Aces at once? Still one point. Going out on your Aces? You still point first.",
      "Four Aces on the pile burn it instead: no pointing, you go again.",
      "Without the variant, the Ace is simply the highest card in the game.",
    ],
  },
  {
    rank: "JOKER",
    card: "🃏",
    name: "Joker",
    variant: "sa",
    color: "#E8372A",
    emoji: "☠️",
    effect:
      "The next player eats the entire pile. Unless someone counters with their own Joker…",
    playsOn: "Anything",
    details: [
      "A counter bounces the punishment back onto the PREVIOUS Joker's player.",
      "Counters can chain. The last Joker stands: the player below it eats the pile, but the Jokers themselves burn out of the game.",
      "Jokers go one at a time. No double-throwing.",
      "Your last card can't be a Joker on a pile that has cards in it: you eat the pile and stay in. On an empty table it takes you out, and the Joker burns.",
    ],
  },
];

export const THREE_RULE: Rule = {
  title: "The 3 is the lowest card",
  body: "Nothing is below a 3. If you're holding one when the game starts, you go first (the 3 of Clubs beats the other 3s) — that's the only nice thing it will ever do for you.",
};

export const SETUP_STEPS: SetupStep[] = [
  {
    title: "Deal three Mystery Cards",
    description:
      "Deal 3 cards face-down in a row to each player. No peeking! These are your Mystery Cards — the last resort, played blind.",
  },
  {
    title: "Deal three Table Top Cards",
    description:
      "Deal 3 cards face-up on top of the Mystery Cards. Everyone can see these. These are your Table Top Cards.",
  },
  {
    title: "Deal three Hole Cards",
    description:
      "Deal 3 cards to each player's hand. These are your Hole Cards — only you know what they are.",
  },
  {
    title: "Swap if you want",
    description:
      "Before play begins, you may swap cards between your hole cards and your table-top cards. Strategy matters — put your best cards where they'll hurt most.",
  },
  {
    title: "A 3 starts the game",
    description:
      "The lowest card in anyone's hole cards goes first: a 3, or if nobody has one, the lowest plain card. Two of the same rank? The suit decides, from low to high: Clubs, Diamonds, Hearts, Spades. So the 3 of Clubs always starts. Play begins clockwise.",
  },
];

export const BASE_RULES: Rule[] = [
  {
    title: "Play equal or higher",
    body: "On your turn, play one or more cards of a single value, equal to or higher than the top of the pile — or a wild card (2, 5, 10, Joker). If you can't (or don't want to), you pick up the entire pile.",
  },
  {
    title: "Play from your hole cards first",
    body: "You must play all hole cards before touching your table-top cards. Once your hole cards are gone, play your table-top cards: you may play any of them, and one that can't beat the pile makes you pick up the pile plus that card (the Table lock house rule makes this strict: only valid table-top plays). Once those are gone, flip mystery cards blind.",
  },
  {
    title: "Draw to three",
    body: "While the draw pile exists, always draw back up to 3 hole cards after playing. Picked up the pile and holding more than 3? No drawing for you.",
  },
  {
    title: "Four of a kind burns",
    body: "Four cards of the same value on top of the pile — played at once or stacked across turns — burns it. The burner goes again. The burn OVERRIDES the cards' own powers: four 8s skip nobody, four Queens reverse nothing.",
  },
  {
    title: "Mystery cards are blind",
    body: "When you flip a mystery card, you don't look first. If it beats the pile, it plays. If it doesn't, you pick up the pile INCLUDING that card. Flip and pray.",
  },
  {
    title: "Last one holding cards loses",
    body: "Play continues until one player remains with cards: the Shithead. First out wins and takes the most league points (4, then 2, then 1); the Shithead gets nothing, and worse.",
  },
];

/** The Stealing house rule: the first row under House rules, stored in the ruleset's `cards`, never in `prison`. */
export const STEALING_RULE: { title: "Stealing"; body: string } = {
  title: "Stealing",
  body: "Complete four of a kind out of turn to burn the pile and take the turn. With Skip on a card, answer a skip with your own skip cards from your seat.",
};

export const PRISON_RULES: PrisonRule[] = [
  {
    title: "Slap the pile",
    body: "When the pile burns, everyone slaps it. Slowest hand (or no hand at all) draws a penalty card.",
    digital: true,
  },
  {
    title: "Reverse on doubles",
    body: "Any pair reverses the direction of play. Redundant if you're already playing with Queens — but chaos stacks.",
    digital: true,
  },
  {
    title: "Shithead shaming",
    body: "The loser is addressed only as 'Shithead' until someone else earns the title. Online, the name renders that way for everyone. It's the law.",
    digital: true,
  },
  {
    title: "Stupid tax",
    body: "Next game, the winner confiscates one of the Shithead's cards — a visible top card, or a face-down hole card if they fancy a gamble — and hands one of their own back. Losing has consequences.",
    digital: true,
  },
  {
    title: "Silent 7",
    body: "When a 7 is played, no one may speak until the next card lands. Anyone who talks picks up the pile. Table only — your phone can't hear you.",
    digital: false,
  },
  {
    title: "Shithead fetches drinks",
    body: "The Shithead is responsible for fetching drinks for the group. Table only. Obviously.",
    digital: false,
  },
  {
    title: "No safety net",
    body: "Play any card you like — but an illegal play means you eat the whole pile.",
    digital: true,
  },
  {
    title: "Tens go low",
    body: "A 10 can only be played on a 9 or lower, so never on a 7 or on anything higher. Without this rule a 10 plays on anything. No more nuking the pile whenever you fancy it.",
    digital: true,
  },
  {
    title: "Table lock",
    body: "Strict table cards: once your hand is empty you can only play table cards that beat the pile. An invalid one can't be played, so you pick up the pile instead. Without it you may play any table card, at the price of the pile and that card if it can't win.",
    digital: true,
  },
];

export const CARD_TYPES: CardType[] = [
  {
    name: "Hole Cards",
    icon: "🃏",
    color: "#FFE034",
    description:
      "Your hand. Only you can see them. Play these first. Draw back to 3 while the deck lasts.",
  },
  {
    name: "Table Top Cards",
    icon: "👁️",
    color: "#60A5FA",
    description:
      "Face-up on the table, covering your Mystery Cards. Everyone sees them. Play these once your hole cards are gone. Choose wisely during the swap phase!",
  },
  {
    name: "Mystery Cards",
    icon: "🕳️",
    color: "#E8372A",
    description:
      "Face-down under your table-top cards. Unknown. Dangerous. You play these blind, last. Flip and pray.",
  },
];

export interface Variant {
  name: string;
  tagline: string;
  description: string;
  cards: string; // display summary of active special cards
}

export const VARIANTS: Variant[] = [
  {
    name: "Core",
    tagline: "The foundation. Four cursed cards.",
    description:
      "The rules everyone learns first: 2 resets, 5 mirrors, 7 forces you under, 10 burns. Clean, mean, and enough to ruin friendships.",
    cards: "2 · 5 · 7 · 10",
  },
  {
    name: "Expansion Pack",
    tagline: "Eight special cards. Maximum hostility.",
    description:
      "Everything in Core, plus: 8 skips, Queens reverse, Aces point at victims, and Jokers start standoffs where somebody eats the whole pile. Played with Jokers in the deck.",
    cards: "2 · 5 · 7 · 8 · 10 · Q · A · 🃏",
  },
  {
    name: "House Rules",
    tagline: "Your table, your law.",
    description:
      "Every special card is a toggle. Mix and match — start from Core or Expansion Pack and flip individual cards on or off. Online, your league locks in its own ruleset and everyone plays by it.",
    cards: "You decide",
  },
];

export const DECK_LIMITS: Rule = {
  title: "Players and deck",
  body: "Shithead plays 2–4 players with one deck. Four is the sweet spot: enough chaos, and everyone fits around the table.",
};

/** Plain ranked cards with no powers, low → high (excludes wilds and variant cards). */
export const PLAIN_RANKS_ROW: QuickRefRow = {
  card: "3 4 6 9 J K",
  name: "Plain cards",
  effect: "No powers. The 3 is the lowest card in the game.",
  playsOn: "Equal or lower",
  variant: "",
};

export const QUICK_REF: QuickRefRow[] = [
  ...CARD_RULES.map((c) => ({
    card: c.card,
    name: c.name,
    effect: c.effect,
    playsOn: c.playsOn,
    variant: c.variant as QuickRefRow["variant"],
  })),
  PLAIN_RANKS_ROW,
  {
    card: "4×",
    name: "Four of a kind",
    effect: "Burns the pile, overriding card powers. Burner goes again.",
    playsOn: "Must match top cards",
    variant: "",
  },
];

/**
 * Short, direct answers for /rules (and /llms-full.txt), after the lead and "Rules at a glance" (content/rulesGlance.ts,
 * which already answers what Shithead is, how you win, the deal and the special cards). Each answer restates a rule
 * written elsewhere on the page; none adds or changes a rule.
 */
export const RULES_ANSWERS: Rule[] = [
  {
    title: "What happens when you can't play?",
    body: "You pick up the entire pile. On your turn you must play one or more cards of a single value, equal to or higher than the top of the pile, or a wild card (2, 5, 10 or Joker).",
  },
  {
    title: "What does a 10 do?",
    body: "A 10 burns the entire pile out of the game and you go again. It plays on anything, a 7 included, and you may finish on one. (With the Tens go low house rule only on a 9 or lower.)",
  },
  {
    title: "What is a mystery card?",
    body: "A face-down card you play blind, last. If it beats the pile it plays; if it doesn't, you pick up the pile including that card.",
  },
  {
    title: "Can you play Shithead with 2 players?",
    body: "Yes. Shithead plays with 2 to 4 players on one deck, and the rules are the same at every table size. See the section on Shithead with 2, 3 or 4 players for the deal at each table size.",
  },
];
