/**
 * Clean copy (DEV-597). The App Store build, Shedder, is a wrapper around this site and must not
 * show vulgar text. Clean copy mode swaps every vulgar UI string for a family-friendly one; the
 * website keeps its own voice. Everything lives here, in one pure module:
 *
 *  - `isCleanCopy` decides the mode: the build switch `NEXT_PUBLIC_CLEAN_COPY=on`, or a user agent
 *    that carries the wrapper's token `Shedder/`.
 *  - `COPY` is the keyed table for strings that code builds and hands out (stickers, call-outs,
 *    the game-over headline, share messages). `copyText(key, clean, vars)` reads it.
 *  - `cleanText` is the term list that turns any other visible text clean (rules, tips, journey,
 *    achievements, the homepage). The DOM boundary (`CleanCopyBoundary`) runs it over the page
 *    after hydration, so a string that no call site knows about is still covered.
 *
 * With clean mode off nothing here changes a character: `COPY[key].web` are today's strings, and a
 * test pins them. Display only: stored keys, ids and the database never see clean copy.
 */

/** The token the wrapper adds to the user agent (Capacitor `overrideUserAgent`, "Shedder/1.0"). */
export const APP_UA_TOKEN = "Shedder/";

export interface CleanCopyInput {
  /** `process.env.NEXT_PUBLIC_CLEAN_COPY`. */
  env?: string | null;
  /** `navigator.userAgent`. */
  userAgent?: string | null;
}

/** True when the build switch is "on" or the user agent carries the wrapper token. */
export function isCleanCopy(input: CleanCopyInput = {}): boolean {
  if (input.env === "on") return true;
  return typeof input.userAgent === "string" && input.userAgent.includes(APP_UA_TOKEN);
}

/** The mode now, from this build's env and (in a browser) the user agent. Never throws. */
export function isCleanCopyNow(): boolean {
  const userAgent = typeof navigator !== "undefined" ? navigator.userAgent : null;
  return isCleanCopy({ env: process.env.NEXT_PUBLIC_CLEAN_COPY, userAgent });
}

/** The mode a server render or a build can know: the env switch only (no user agent there). */
export function isCleanCopyAtBuild(): boolean {
  return isCleanCopy({ env: process.env.NEXT_PUBLIC_CLEAN_COPY });
}

// ---------------------------------------------------------------------------------------------
// Keyed table
// ---------------------------------------------------------------------------------------------

export interface CopyEntry {
  /** Today's string, byte for byte. `{name}` style slots are filled from `vars`. */
  web: string;
  clean: string;
}

export const COPY = {
  "site.name": { web: "Shithead", clean: "Shedder" },
  "wordmark.nav": { web: "SHITHEAD", clean: "SHEDDER" },
  "wordmark.top": { web: "SHIT", clean: "SHED" },
  "wordmark.bottom": { web: "HEAD", clean: "IT" },
  "site.tagline": { web: "All is fair in war and shit.", clean: "All is fair in war and cards." },
  "site.title": { web: "Play Shithead Online | shithead.eu", clean: "Play Shedder Online | shithead.eu" },
  "site.manifestName": { web: "Shithead — The Card Game", clean: "Shedder — The Card Game" },
  "og.alt": {
    web: "Let's play shithead! All is fair in war and shit.",
    clean: "Let's play Shedder! All is fair in war and cards.",
  },
  "og.word": { web: "shithead!", clean: "Shedder!" },
  "sticker.eat": { web: "Eat shit!", clean: "Take the pile!" },
  "sticker.eatWrong": { web: "Wrong card. Eat shit!", clean: "Wrong card. Take the pile!" },
  "sticker.eatAria": {
    web: "Eat shit! You picked up the pile.",
    clean: "Oops! You picked up the pile.",
  },
  "toast.wrongCardNamed": { web: "Wrong card. {name} eats shit!", clean: "Wrong card. {name} takes the pile!" },
  "showdown.mineEat": { web: "Haha, eat shit!", clean: "Haha, take the pile!" },
  "joker.pill": { web: "Will eat shit", clean: "Takes the pile" },
  "joker.label": { web: "will eat shit", clean: "takes the pile" },
  "balloon.lastCard": { web: "SHITHEAD!", clean: "LAST CARD!" },
  "gameover.officialMine": { web: "You're the official shithead", clean: "You're the official loser" },
  "gameover.officialOther": { web: "{name} is the official shithead", clean: "{name} is the official loser" },
  "gameover.mine": { web: "You're the shithead", clean: "You came last" },
  "gameover.badge": { web: "Shithead", clean: "Last place" },
  "series.word": { web: "SHIT", clean: "SHED" },
  "series.label": { web: "SHIT series", clean: "SHED series" },
  "share.leagueTitle": { web: "Join my league on Shithead", clean: "Join my league on Shedder" },
  "share.leagueText": { web: "Join {subject} on Shithead.", clean: "Join {subject} on Shedder." },
  "share.leagueTextFrom": {
    web: "{inviter} invites you to join {subject} on Shithead.",
    clean: "{inviter} invites you to join {subject} on Shedder.",
  },
  "share.roomOpening": { web: "Join my Shithead table.", clean: "Join my Shedder table." },
  "share.roomOpeningFrom": {
    web: "{inviter} invites you to a game of Shithead.",
    clean: "{inviter} invites you to a game of Shedder.",
  },
  "og.rulesetKicker": { web: "Shithead ruleset", clean: "Shedder ruleset" },
  "share.rulesetTitle": { web: "Try this Shithead ruleset", clean: "Try this Shedder ruleset" },
  "share.rulesetText": { web: 'Try the ruleset "{ruleset}" on Shithead.', clean: 'Try the ruleset "{ruleset}" on Shedder.' },
  "share.rulesetTextBare": { web: "Try this ruleset on Shithead.", clean: "Try this ruleset on Shedder." },
  "share.roomTitle": { web: "Join my Shithead table", clean: "Join my Shedder table" },
} as const satisfies Record<string, CopyEntry>;

export type CopyKey = keyof typeof COPY;

/** The string for `key` in the given mode, with `{slot}` placeholders filled from `vars`. */
export function copyText(key: CopyKey, clean: boolean, vars?: Record<string, string>): string {
  const entry: CopyEntry = COPY[key];
  const raw = clean ? entry.clean : entry.web;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m));
}

// ---------------------------------------------------------------------------------------------
// Term list for everything else
// ---------------------------------------------------------------------------------------------

/** Keeps the case style of `src` (ALL CAPS, Capitalised or lower) on `repl`. */
function matchCase(src: string, repl: string): string {
  if (src.length > 1 && src === src.toUpperCase()) return repl.toUpperCase();
  if (src[0] !== src[0].toLowerCase()) return repl[0].toUpperCase() + repl.slice(1);
  return repl;
}

// "shithead" as part of the domain or an address is never touched. No lookbehind (older iOS
// WebViews reject the syntax): the character before is captured and put back.
const NOT_DOMAIN_BEFORE = String.raw`(^|[^\w@./-])`;
const NOT_DOMAIN_AFTER = String.raw`(?![\w]|\.eu)`;

type Rule = [RegExp, string | ((m: string, ...g: string[]) => string)];

/**
 * Ordered, first rules first. Whole-text rules (anchored) cover a label that is just the word
 * (a stat column, the ribbon); the rest are phrases. "Shithead" the player who loses becomes
 * "loser" or "last place", "Shithead" the product becomes "Shedder".
 */
const RULES: Rule[] = [
  [/^(\s*)SHITHEAD!(\s*)$/, "$1LAST CARD!$2"],
  [/^(\s*)SHITHEAD(\s*)$/, "$1LOSER$2"],
  [/^(\s*)Shithead!(\s*)$/, "$1Loser!$2"],
  [/^(\s*)Shithead(\s*)$/, "$1Last place$2"],
  [/^(\s*)Shithead ×(\d+)(\s*)$/, "$1Last place ×$2$3"],
  [/^(\s*)\u{1F4A9}(\s*)$/u, "$1\u{1F62C}$2"],
  [/ ?\u{1F4A9}/gu, ""],
  [/\bAll is fair in war and shit\b/gi, (m) => matchCase(m, "all is fair in war and cards")],
  [/\bEat shit! You picked up the pile\./g, "Oops! You picked up the pile."],
  [/\b(eats?) shit\b/gi, (m, v) => matchCase(m, /s$/i.test(v) ? "takes the pile" : "take the pile")],
  [/\bS-H-I-T\b/g, "S-H-E-D"],
  [/\bSHIT series\b/g, "SHED series"],
  [/\bSHIT\b/g, "SHED"],
  [/\bLord Shithead\b/g, "Lord Shed"],
  [/\bOld fart\b/g, "Old Gramps"],
  [/\bTweaker\b/g, "Jitters"],
  // Grandma's homepage line (DEV-1266): no drug reference in the app build.
  [/\bwhen I was high at a festival\b/g, "when I was dancing at a festival"],
  [/don't be the shithead \(the card kind is fine\)/gi, "don't be a sore loser"],
  [/'Shithead'/g, "'Loser'"],
  [/\b(the) Shithead (mascot|card game|game|app|site)\b/gi, "$1 Shedder $2"],
  [/\bShitheads\b/g, "Losers"],
  [/\bSHITHEADS\b/g, "LOSERS"],
  [/\bshitheads\b/g, "losers"],
  [/\bShithead of the month\b/g, "Loser of the month"],
  [/\bShithead finishes\b/g, "Last-place finishes"],
  [/\bShithead shaming\b/g, "Loser shaming"],
  [/\bShithead fetches drinks\b/g, "The loser fetches drinks"],
  [/\bShithead ×(\d+)/g, "Last place ×$1"],
  [
    new RegExp(String.raw`\b(the|a|official|new) shithead${NOT_DOMAIN_AFTER}`, "gi"),
    (m, art) => `${art} ${/SHITHEAD$/.test(m) ? "LOSER" : "loser"}`,
  ],
  [new RegExp(`${NOT_DOMAIN_BEFORE}Shithead${NOT_DOMAIN_AFTER}`, "g"), "$1Shedder"],
  [new RegExp(`${NOT_DOMAIN_BEFORE}SHITHEAD${NOT_DOMAIN_AFTER}`, "g"), "$1SHEDDER"],
  [new RegExp(`${NOT_DOMAIN_BEFORE}shithead${NOT_DOMAIN_AFTER}`, "g"), "$1loser"],
  // Safety net: any vulgar word nothing above knows about.
  [/\bshitty\b/gi, (m) => matchCase(m, "messy")],
  [/\bshit\b/gi, (m) => matchCase(m, "mess")],
  [/\bcrap\b/gi, (m) => matchCase(m, "junk")],
  [/\bfarts?\b/gi, (m) => matchCase(m, "toot")],
  [/\bpiss(ed|ing)?\b/gi, (m) => matchCase(m, "annoy")],
  [/\bdamn\b/gi, (m) => matchCase(m, "darn")],
];

const QUICK_CHECK = /shit|crap|fart|piss|damn|Tweaker|high at a festival|\u{1F4A9}/iu;

/** The clean version of any visible text. Idempotent; text without a vulgar term is returned as is. */
export function cleanText(text: string): string {
  if (!text || !QUICK_CHECK.test(text)) return text;
  let out = text;
  for (const [re, repl] of RULES) {
    out = out.replace(re, repl as string);
  }
  return out;
}

/** What a player or the page shows for a text in the given mode. */
export function displayText(text: string, clean: boolean): string {
  return clean ? cleanText(text) : text;
}

/** A character's name in the given mode (display only; the stored key never changes). */
export function cleanCharacterName(name: string, clean: boolean): string {
  return clean ? cleanText(name) : name;
}

/** Terms no clean-mode string may still hold (used by tests). */
export const VULGAR_TERMS = /\b(shit\w*|fuck\w*|crap\w*|fart\w*|piss\w*|turd\w*|bitch\w*|bastard\w*|damn\w*)\b/i;

/** Vulgar text left in `text` once the domain and addresses are set aside; null when clean. */
export function vulgarLeft(text: string): string | null {
  const stripped = text.replace(/[\w.@/:-]*shithead\.eu[\w/.-]*/gi, "");
  const m = stripped.match(VULGAR_TERMS);
  return m ? m[0] : null;
}
