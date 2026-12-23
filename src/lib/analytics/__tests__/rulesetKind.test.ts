import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { advancedConfig, standardConfig } from "@/engine";
import type { RuleConfig } from "@/engine";
import { rulesetOf } from "../helpers";

// DEV-534: analytics.ruleset_kind (SQL, migration 0041) and rulesetOf (browser events) must agree.
// There is no database in tests, so the table below pins the TypeScript side and the second
// describe pins that the migration spells out every rule, so the two cannot drift silently.

const legacy = (cards: Record<string, boolean>, deckCount = 1) =>
  ({ deckCount, cards: { fourKindSteal: true, counterEight: false, ...cards } }) as unknown as RuleConfig;

const withPowers = (c: RuleConfig, patch: Partial<RuleConfig>): RuleConfig => ({ ...c, ...patch });

const LEGACY_ADVANCED = { mirror5: true, under7: true, skip8: true, reverseQ: true, nominateA: true, joker: true, counterEight: true };

const CASES: [string, unknown, "basic" | "sa" | "custom"][] = [
  ["Standard preset", standardConfig(1), "basic"],
  ["Advanced preset", advancedConfig(1), "sa"],
  ["Standard with a name", { ...standardConfig(1), name: "Friday rules" }, "basic"],
  ["Advanced with a name", { ...advancedConfig(1), name: "Friday rules" }, "sa"],
  ["Standard with a prison house rule", { ...standardConfig(1), prison: { ...standardConfig(1).prison, noSafetyNet: true } }, "basic"],
  ["Standard plus one joker", withPowers(standardConfig(1), { jokers: 1 }), "custom"],
  ["Standard without four-of-a-kind steal", { ...standardConfig(1), cards: { fourKindSteal: false, counterEight: false } }, "basic"],
  ["Standard with burn on another rank", withPowers(standardConfig(1), { powers: { reset: "2", mirror: "5", under: "7", burn: "K" } }), "custom"],
  ["Standard with skip only", withPowers(standardConfig(1), { powers: { ...standardConfig(1).powers, skip: "8" } }), "custom"],
  ["Advanced with 4 jokers", withPowers(advancedConfig(1), { jokers: 4 }), "custom"],
  ["Advanced without counter-eight", { ...advancedConfig(1), cards: { fourKindSteal: true, counterEight: false } }, "sa"],
  ["Advanced without any steal", { ...advancedConfig(1), cards: { fourKindSteal: false, counterEight: false } }, "sa"],
  ["Standard with counter-eight on", { ...standardConfig(1), cards: { fourKindSteal: false, counterEight: true } }, "basic"],
  ["Advanced with reverse moved", withPowers(advancedConfig(1), { powers: { ...advancedConfig(1).powers, reverse: "K" } }), "custom"],
  ["Standard without the mirror", withPowers(standardConfig(1), { powers: { reset: "2", under: "7", burn: "10" } }), "custom"],
  ["Legacy Standard (switches)", legacy({ mirror5: true, under7: true }), "basic"],
  ["Legacy Advanced (switches)", legacy(LEGACY_ADVANCED), "sa"],
  ["Legacy skip only", legacy({ mirror5: true, under7: true, skip8: true }), "custom"],
  ["Legacy Advanced on two decks (4 jokers)", legacy(LEGACY_ADVANCED, 2), "custom"],
  ["Legacy without mirror", legacy({ under7: true }), "custom"],
  ["No ruleset", null, "basic"],
  ["No cards", {}, "basic"],
];

describe("rulesetOf kinds", () => {
  test.each(CASES)("%s is %s", (_name, config, expected) => {
    expect(rulesetOf(config as { cards?: object } | null)).toBe(expected);
  });
});

describe("migration 0041 mirrors the classifier", () => {
  const sql = readFileSync(
    path.resolve(__dirname, "../../../../supabase/migrations/0041_ruleset_kind_ignores_stealing.sql"),
    "utf8",
  );
  const code = sql.replace(/--[^\n]*/g, "");

  test("keeps the function signature and attributes of 0010", () => {
    expect(code).toMatch(/create\s+or\s+replace\s+function\s+analytics\.ruleset_kind\(r jsonb\)\s+returns text\s+language sql\s+immutable\s+set search_path = ''/i);
    expect(code).not.toMatch(/drop\s/i);
  });

  test("is one function statement with nothing but comments before it", () => {
    expect(code.trim().startsWith("create or replace function analytics.ruleset_kind")).toBe(true);
    expect(code.match(/create\s+or\s+replace/gi)).toHaveLength(1);
  });

  test("returns all three kinds", () => {
    for (const kind of ["'basic'", "'sa'", "'custom'"]) expect(code).toContain(kind);
  });

  test("Standard and Advanced presets are spelled out", () => {
    for (const rule of [
      "p.reset = '2'", "p.mirror = '5'", "p.under = '7'", "p.burn = '10'",
      "p.skip is null", "p.reverse is null", "p.nominate is null", "p.jokers = 0",
      "p.skip = '8'", "p.reverse = 'Q'", "p.nominate = 'A'", "p.jokers = 2",
    ]) {
      expect(code).toContain(rule);
    }
  });

  test("reads the legacy switches like powersOf and jokerCount", () => {
    for (const rule of [
      "'mirror5'", "'under7'", "'skip8'", "'reverseQ'", "'nominateA'", "'joker'", "'deckCount'",
      "'powers'", "'jokers'",
    ]) {
      expect(code).toContain(rule);
    }
  });

  test("ignores the steal flags", () => {
    expect(code).not.toMatch(/four_kind_steal|counter_eight|fourKindSteal|counterEight/);
  });

  test("never reads a ruleset name", () => {
    expect(code).not.toMatch(/'name'/);
  });
});
