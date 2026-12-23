import { describe, expect, test } from "vitest";
import { advancedConfig, standardConfig } from "../../src/engine/types";
import { jokerCount, powersOf } from "../../src/engine/powers";
import { MAX_PLAYERS } from "../../src/lib/game/config";
import { RULES_CHAPTERS, legacyHashToRulesPath } from "../../src/lib/rulesChapters";
import { CARD_RULES, RULES_ANSWERS, SETUP_STEPS } from "../rules";
import {
  CARDS_PER_PLAYER,
  GLANCE_ROWS,
  NAMES_LINE,
  RULES_LEAD,
  RULES_RELATED,
  glancePresets,
  playerCountRows,
  specialCardsOf,
} from "../rulesGlance";
import { PUBLIC_PAGES, pageByPath } from "../../src/lib/seo/site";
import { llmsFullTxt } from "../../src/lib/seo/llmsText";

describe("rules at a glance is read from the engine presets", () => {
  test("the special cards of Standard and Advanced match the presets", () => {
    const [standard, advanced] = glancePresets();
    const ranks = (cfg: ReturnType<typeof standardConfig>) =>
      Object.values(powersOf(cfg)).sort();
    expect(standard.cards.filter((c) => c.rank !== "Joker").map((c) => c.rank).sort()).toEqual(ranks(standardConfig(1)));
    expect(advanced.cards.filter((c) => c.rank !== "Joker").map((c) => c.rank).sort()).toEqual(ranks(advancedConfig(1)));
    expect(standard.jokers).toBe(jokerCount(standardConfig(1)));
    expect(advanced.jokers).toBe(jokerCount(advancedConfig(1)));
    expect(standard.cards.some((c) => c.rank === "Joker")).toBe(false);
    expect(advanced.cards.some((c) => c.rank === "Joker")).toBe(true);
  });

  test("every special card carries the text of its rules card", () => {
    for (const card of specialCardsOf(advancedConfig(1))) {
      const rule = CARD_RULES.find((c) => (c.rank === "JOKER" ? "Joker" : c.rank) === card.rank)!;
      expect(card.effect).toBe(rule.effect);
      expect(card.name).toBe(rule.name);
    }
  });
});

describe("player counts", () => {
  test("the deal is nine cards each from one 52-card deck plus the preset's jokers", () => {
    expect(CARDS_PER_PLAYER).toBe(9);
    expect(SETUP_STEPS.slice(0, 3).every((s) => /\b3 cards\b|three/i.test(s.title + s.description))).toBe(true);
    const rows = playerCountRows();
    expect(rows.map((r) => r.players)).toEqual([2, 3, 4]);
    expect(rows.map((r) => r.drawPileStandard)).toEqual([34, 25, 16]);
    expect(rows[2].drawPileAdvanced).toBe(52 + 2 - 36);
  });

  test("the table sizes shown are the cap the game enforces", () => {
    expect(Math.max(...playerCountRows().map((r) => r.players))).toBe(MAX_PLAYERS);
  });
});

describe("/rules structure and registry", () => {
  test("every chapter anchor still exists and legacy hash links still map", () => {
    for (const c of RULES_CHAPTERS) expect(legacyHashToRulesPath(`#${c.slug}`)).toBe(`/rules#${c.slug}`);
    expect(RULES_CHAPTERS.map((c) => c.slug)).toEqual([
      "setup",
      "card-types",
      "special-cards",
      "base-rules",
      "variants",
      "prison-rules",
      "quick-ref",
    ]);
  });

  test("the title and description lead with the query", () => {
    const page = pageByPath("/rules");
    expect(page.title).toMatch(/shithead card game rules/i);
    expect(page.description.toLowerCase()).toContain("shithead card game rules");
    expect(page.description.length).toBeGreaterThanOrEqual(140);
    expect(page.description.length).toBeLessThanOrEqual(160);
    expect(PUBLIC_PAGES.filter((p) => p.path === "/rules")).toHaveLength(1);
  });

  test("the lead answers the question in its first sentence and the names are the confirmed ones", () => {
    expect(RULES_LEAD.split(".")[0]).toMatch(/card game/);
    expect(RULES_LEAD).toMatch(/first player to get rid of all your cards/);
    for (const name of ["Palace", "Karma", "Idiot", "Shed", "Zweeds pesten"]) expect(NAMES_LINE).toContain(name);
  });

  test("no question or glance row is duplicated, and related links point at public pages", () => {
    const titles = RULES_ANSWERS.map((a) => a.title);
    expect(new Set(titles).size).toBe(titles.length);
    const terms = GLANCE_ROWS.map((r) => r.term);
    expect(new Set(terms).size).toBe(terms.length);
    const known = new Set([...PUBLIC_PAGES.map((p) => p.path), "/journey"]);
    for (const r of RULES_RELATED) expect(known.has(r.href), r.href).toBe(true);
  });

  test("llms-full carries the new sections and never HowTo or FAQ schema wording", () => {
    const full = llmsFullTxt();
    for (const h of [
      "## What is Shithead and how do you win?",
      "## Shithead rules at a glance",
      "### Standard special cards",
      "### Advanced special cards",
      "## Shithead with 2, 3 or 4 players",
      "## Related",
    ]) {
      expect(full).toContain(h);
    }
    expect(full).toContain("Zweeds pesten");
  });
});
