// Plain-text views of the site for language models (llmstxt.org). Both are generated from data the site
// already has (the page registry and content/rules.ts), so they cannot drift from the pages.
import {
  BASE_RULES,
  CARD_RULES,
  CARD_TYPES,
  DECK_LIMITS,
  PRISON_RULES,
  STEALING_RULE,
  QUICK_REF,
  RULES_ANSWERS,
  SETUP_STEPS,
  THREE_RULE,
  VARIANTS,
} from "../../../content/rules";
import {
  GLANCE_ROWS,
  NAMES_LINE,
  PLAYER_COUNT_INTRO,
  PLAYER_COUNT_NOTES,
  RULES_LEAD,
  RULES_RELATED,
  RULES_STEPS,
  glancePresets,
  playerCountRows,
} from "../../../content/rulesGlance";
import { markdownUrlPath } from "./negotiation";
import { HOME_DESCRIPTION, PUBLIC_PAGES, SITE_URL, absoluteUrl, pageByPath } from "./site";

export const SITE_SUMMARY =
  "Shithead is a card game for 2 to 4 players with one deck: get rid of all your cards, and the last player still holding cards is the shithead. " +
  "shithead.eu is a free browser version with private rooms for friends, solo practice against bots, leagues with leaderboards, custom rulesets and house rules. No download.";

/** /llms.txt: the index, in the llmstxt.org shape (H1, blockquote summary, H2 sections of links). */
export function llmsTxt(): string {
  const link = (path: string) => {
    const page = pageByPath(path);
    return `- [${page.title ?? "Shithead online"}](${absoluteUrl(path)}): ${page.summary} Markdown: ${SITE_URL}${markdownUrlPath(path)}`;
  };
  const lines = [
    "# shithead.eu",
    "",
    `> ${SITE_SUMMARY}`,
    "",
    HOME_DESCRIPTION,
    "",
    "## Learn the game",
    "",
    link("/rules"),
    link("/variants"),
    `- [Full rules as plain text](${SITE_URL}/llms-full.txt): every rule, special card and house rule in one text file.`,
    "",
    "## Play",
    "",
    link("/"),
    link("/practice"),
    link("/leagues"),
    "",
    "## Legal",
    "",
    link("/privacy"),
    link("/terms"),
    "",
    "## Optional",
    "",
    `- Markdown: every page above has a markdown version at its URL plus .md (the home page is ${SITE_URL}/index.md), or send Accept: text/markdown to the normal URL.`,
    "- Contact: contact@shithead.eu",
    "",
  ];
  // Every registry page must appear above; keeps the file honest if a page is added to the registry.
  const missing = PUBLIC_PAGES.filter((p) => !lines.some((l) => l.includes(`(${absoluteUrl(p.path)})`)));
  if (missing.length) {
    lines.splice(lines.indexOf("## Optional"), 0, "## More", "", ...missing.map((p) => link(p.path)), "");
  }
  return lines.join("\n");
}

function bullets(items: string[]): string[] {
  return items.map((i) => `- ${i}`);
}

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ").trim();
}

function mdTable(header: string[], rows: string[][]): string[] {
  return [
    `| ${header.map(cell).join(" | ")} |`,
    `| ${header.map(() => "---").join(" | ")} |`,
    ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`),
    "",
  ];
}

/**
 * The rules as markdown sections (from "What is Shithead" to "Related"), rendered from content/rules.ts and
 * content/rulesGlance.ts. Shared by /llms-full.txt and the markdown version of /rules, so the copy lives
 * once. `tables` renders the player-count rows and the quick reference as markdown tables.
 */
export function rulesBodyLines({ tables }: { tables: boolean }): string[] {
  const out: string[] = [
    "## What is Shithead and how do you win?",
    "",
    RULES_LEAD,
    "",
    ...RULES_STEPS.map((s, i) => `${i + 1}. ${s.title}: ${s.body}`),
    "",
    NAMES_LINE,
    "",
    "## Shithead rules at a glance",
    "",
    ...GLANCE_ROWS.map((r) => `- ${r.term}: ${r.body}`),
    "",
    ...glancePresets().flatMap((p) => [
      `### ${p.label} special cards`,
      "",
      ...p.cards.map((c) => `- ${c.rank === c.name ? c.name : `${c.rank} (${c.name})`}: ${c.effect}`),
      "",
    ]),
    "## Short answers",
    "",
    ...RULES_ANSWERS.flatMap((a) => [`### ${a.title}`, "", a.body, ""]),
    "## Shithead with 2, 3 or 4 players",
    "",
    PLAYER_COUNT_INTRO,
    "",
    ...(tables
      ? mdTable(
          ["Players", "Cards dealt", "Draw pile (Standard)", "Draw pile (Advanced)"],
          playerCountRows().map((r) => [String(r.players), String(r.dealt), String(r.drawPileStandard), String(r.drawPileAdvanced)]),
        )
      : playerCountRows().map(
          (r) => `- ${r.players} players: ${r.dealt} cards dealt, draw pile of ${r.drawPileStandard} (Standard) or ${r.drawPileAdvanced} (Advanced).`,
        )),
    ...PLAYER_COUNT_NOTES.map((n) => `- ${n}`),
    "",
    `## ${DECK_LIMITS.title}`,
    "",
    DECK_LIMITS.body,
    "",
    "## Setup",
    "",
    ...SETUP_STEPS.map((s, i) => `${i + 1}. ${s.title}: ${s.description}`),
    "",
    "## Card types",
    "",
    ...CARD_TYPES.map((c) => `- ${c.name}: ${c.description}`),
    "",
    "## Special cards",
    "",
    "Variant: Core cards are in the standard game; SA cards (South African variant, available online as the Advanced ruleset you load from the marketplace) add more.",
    "",
  ];
  for (const c of CARD_RULES) {
    out.push(`### ${c.name} (${c.rank === "JOKER" ? "Joker" : c.card}, ${c.variant === "core" ? "Core" : "SA variant"})`, "");
    out.push(`${c.effect} Plays on: ${c.playsOn}.`, "");
    if (c.details.length) out.push(...bullets(c.details), "");
  }
  out.push(`### ${THREE_RULE.title}`, "", THREE_RULE.body, "");
  out.push("## Base rules", "", ...BASE_RULES.map((r, i) => `${i + 1}. ${r.title}: ${r.body}`), "");
  out.push("## Variants", "", ...VARIANTS.map((v) => `- ${v.name} (${v.cards}): ${v.tagline} ${v.description}`), "");
  out.push(
    "## House rules",
    "",
    `- ${STEALING_RULE.title}: ${STEALING_RULE.body}`,
    ...PRISON_RULES.map((r) => `- ${r.title}${r.digital ? "" : " (table only, not in the online game)"}: ${r.body}`),
    "",
  );
  out.push(
    "## Quick reference",
    "",
    ...(tables
      ? mdTable(
          ["Card", "Name", "Effect", "Plays on"],
          QUICK_REF.map((r) => [r.card, r.name, r.effect, r.playsOn]),
        )
      : [...QUICK_REF.map((r) => `- ${r.card} ${r.name}: ${r.effect} Plays on: ${r.playsOn}.`), ""]),
  );
  out.push("## Related", "", ...RULES_RELATED.map((r) => `- [${r.label}](${absoluteUrl(r.href)}): ${r.body}`), "");
  return out;
}

/** /llms-full.txt: the rules of the game as plain text, rendered from content/rules.ts. */
export function llmsFullTxt(): string {
  return [
    "# Shithead: the rules (shithead.eu)",
    "",
    `> ${SITE_SUMMARY}`,
    "",
    `Source: ${absoluteUrl("/rules")}. The same rules, as plain text.`,
    "",
    ...rulesBodyLines({ tables: false }),
  ].join("\n");
}
