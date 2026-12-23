// Markdown renderings of the public pages for AI agents and other text clients. Every body is built from
// the same data the HTML pages read (page registry, content/rules.ts, content/variants.ts, the legal docs),
// so the two cannot drift. Pure functions, no React, no Supabase.
import { RULES_ANSWERS, STEALING_RULE } from "../../../content/rules";
import {
  ADVANCED_SUMMARY,
  FAQS,
  HOUSE_RULES,
  INTRO,
  JOKER_COUNTS,
  STANDARD_SUMMARY,
  powerRows,
} from "../../../content/variants";
import { PRIVACY } from "../../../content/privacy";
import { TERMS } from "../../../content/terms";
import type { LegalDoc } from "../../../content/legal";
import { SITE_SUMMARY as SUMMARY, rulesBodyLines } from "./llmsText";
import { PRISON_RULES } from "../../../content/rules";
import { CONTACT_EMAIL, HOME_DESCRIPTION, SITE_URL, absoluteUrl, pageByPath } from "./site";

/** One table cell: no pipes or line breaks. */
function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ").trim();
}

function table(header: string[], rows: string[][]): string[] {
  return [
    `| ${header.map(cell).join(" | ")} |`,
    `| ${header.map(() => "---").join(" | ")} |`,
    ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`),
    "",
  ];
}

function bullets(items: string[]): string[] {
  return [...items.map((i) => `- ${i}`), ""];
}

function link(label: string, path: string): string {
  return `[${label}](${absoluteUrl(path)})`;
}

/** The shared top of every page: H1, canonical URL, last modified, description. */
function head(path: string): string[] {
  const page = pageByPath(path);
  return [
    `# ${page.title ?? "Play Shithead Online"}`,
    "",
    `Canonical URL: ${absoluteUrl(path)}`,
    `Last modified: ${page.lastModified}`,
    "",
    `> ${page.description}`,
    "",
  ];
}

const SITE_LINKS = [
  `- ${link("Home", "/")}`,
  `- ${link("Rules", "/rules")}`,
  `- ${link("Variants and house rules", "/variants")}`,
  `- ${link("Practice against bots", "/practice")}`,
  `- ${link("Leagues", "/leagues")}`,
  `- Everything as plain text for models: [llms.txt](${SITE_URL}/llms.txt), [llms-full.txt](${SITE_URL}/llms-full.txt)`,
];

function homeMarkdown(): string[] {
  return [
    ...head("/"),
    SUMMARY,
    "",
    HOME_DESCRIPTION,
    "",
    "## Game modes",
    "",
    ...bullets([
      `Play solo against one, two or three bots, no sign-in: ${link("Practice", "/practice")}.`,
      `Story Mode: somebody stole Grandma's favourite deck of cards, a royal prince's gift. Gather clues on a journey against the bots and face the thief (free account): ${link("Story Mode", "/journey")}.`,
      `Play with friends in a private room: share the room link and everyone joins from a browser. ${link("Rules", "/rules")}.`,
      `Keep score across games in a league with a leaderboard: ${link("Leagues", "/leagues")}.`,
      `Play Standard, add special cards in Custom, or load Advanced from the marketplace: ${link("Variants and house rules", "/variants")}.`,
    ]),
    "## Short answers",
    "",
    ...RULES_ANSWERS.flatMap((a) => [`### ${a.title}`, "", a.body, ""]),
    "## Pages",
    "",
    ...SITE_LINKS,
    "",
    "## Contact",
    "",
    CONTACT_EMAIL,
    "",
  ];
}

function rulesMarkdown(): string[] {
  return [...head("/rules"), SUMMARY, "", ...rulesBodyLines({ tables: true })];
}

function variantsMarkdown(): string[] {
  const rows = powerRows();
  return [
    ...head("/variants"),
    INTRO,
    "",
    "## Standard and Advanced: the two common rule sets",
    "",
    "Standard is the classic four special cards. Advanced is a ruleset you load from the marketplace: it adds skips, reverses, nominations and jokers. Both are played with one deck.",
    "",
    ...table(
      ["Setting", "Standard", "Advanced"],
      [
        ["Special cards", "2, 5, 7, 10", "2, 5, 7, 8, 10, Q, A"],
        ["Jokers", String(STANDARD_SUMMARY.jokers), String(ADVANCED_SUMMARY.jokers)],
      ],
    ),
    `Stealing is a house rule: switch it on for any table. It starts off; loading Advanced from the marketplace switches it on. ${STEALING_RULE.body}`,
    "",
    "## What each special card does",
    "",
    "Seven powers exist. A power lives on a rank, and no rank carries more than one.",
    "",
    ...table(
      ["Power", "What it does", "Standard", "Advanced"],
      rows.map((r) => [r.name, r.does, r.standard ?? "Not used", r.advanced ?? "Not used"]),
    ),
    `Jokers are separate: a joker makes the next player eat the pile unless they counter with a joker of their own, and counters can chain. The full wording of every card is in ${link("the rules", "/rules")}.`,
    "",
    "## Custom rules: build your own variant",
    "",
    `In a custom ruleset you put each of the seven powers on any rank, or switch it off. You also choose the joker count (${JOKER_COUNTS.join(", ")}), and Stealing as a house rule. Plain cards compare by value, with the 2 lowest and the ace highest. Save a ruleset, use it for a private room or a league, or publish it to the ruleset marketplace.`,
    "",
    "## House rules you can switch on",
    "",
    ...bullets(HOUSE_RULES.map((r) => `${r.title}: ${r.body}`)),
    "### Beginner and Expert tables",
    "",
    "Every table is Beginner or Expert. On a Beginner table, cards you cannot legally play are greyed out. On an Expert table any card can be played, and a card that cannot beat the pile makes you pick up the whole pile.",
    "",
    "### Table-only rules",
    "",
    "These are fun around a real table but cannot be enforced by an app:",
    "",
    ...bullets(PRISON_RULES.filter((r) => !r.digital).map((r) => `${r.title}: ${r.body}`)),
    "## Common questions",
    "",
    ...FAQS.flatMap((f) => [`### ${f.q}`, "", f.a, ""]),
    "## Play these rules online",
    "",
    `Pick Standard, add special cards in Custom, or load Advanced from the marketplace when you create a private room, or ${link("play a free practice game", "/practice")} against bots first.`,
    "",
  ];
}

function practiceMarkdown(): string[] {
  return [
    ...head("/practice"),
    "Practice is a solo game against one, two or three bots (you pick) in the browser. It needs no account, makes no game requests to a server and does not count for leagues or rankings.",
    "",
    "## What it offers",
    "",
    ...bullets([
      "One human against one, two or three bots, a full round of Shithead.",
      "Choose Standard, add special cards in Custom, or load Advanced from the marketplace before the deal.",
      "A short tour of the special cards before the first deal.",
      "Bots play under fixed character names and react with emotes.",
    ]),
    "The game itself is an interactive page and cannot be read as text. To learn the game from text, use the pages below.",
    "",
    "## Related pages",
    "",
    `- ${link("Rules", "/rules")}`,
    `- ${link("Variants and house rules", "/variants")}`,
    `- ${link("Start a practice game", "/practice")}`,
    "",
  ];
}

function leaguesMarkdown(): string[] {
  return [
    ...head("/leagues"),
    "A league is a group of players who keep one score across many games. The leaderboard is interactive and needs a signed-in account, so this page only describes what leagues are.",
    "",
    "## How leagues work",
    "",
    ...bullets([
      "Each finished game in a league scores points: 4 for the winner, 2 for second, 1 for third and 0 for the shithead.",
      "The leaderboard orders by points, then fewer shithead finishes, then more wins, then fewer games.",
      "A league has a ruleset (Standard or custom, which can be an Advanced ruleset from the marketplace) that every game in it uses.",
      "Join with a code or an invitation; the league's admin chooses whether it is invite only, by request or public.",
    ]),
    "## Related pages",
    "",
    `- ${link("Rules", "/rules")}`,
    `- ${link("Variants and house rules", "/variants")}`,
    `- ${link("Home", "/")}`,
    "",
  ];
}

function legalMarkdown(path: string, doc: LegalDoc): string[] {
  const out = [...head(path), doc.lede, "", `Last updated ${doc.updated}.`, ""];
  for (const s of doc.sections) {
    out.push(`## ${s.heading}`, "");
    for (const p of s.paragraphs ?? []) out.push(p, "");
    if (s.items?.length) out.push(...bullets(s.items));
  }
  return out;
}

/** Markdown for a public page, or null when the path has no markdown version. */
export function markdownFor(path: string): string | null {
  let lines: string[];
  switch (path) {
    case "/":
      lines = homeMarkdown();
      break;
    case "/rules":
      lines = rulesMarkdown();
      break;
    case "/variants":
      lines = variantsMarkdown();
      break;
    case "/practice":
      lines = practiceMarkdown();
      break;
    case "/leagues":
      lines = leaguesMarkdown();
      break;
    case "/privacy":
      lines = legalMarkdown(path, PRIVACY);
      break;
    case "/terms":
      lines = legalMarkdown(path, TERMS);
      break;
    default:
      return null;
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}
