import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildRoomConfig } from "../config";
import {
  RULESET_NAME_MAX,
  cleanRulesetName,
  configInput,
  customRulesetShapeProblem,
  presetRuleset,
  rulesetDisplayName,
  rulesetLine,
  rulesetNameProblem,
  sameCustomRuleset,
  toStoredRuleset,
  DEFAULT_GAME_CONFIG,
} from "../customRuleset";
import { preferredBodyProblem, prisonForTable, rowToSavedRuleset, rulesetFromRequest } from "../savedRulesets";
import { HOUSE_PRISON_KEYS, houseFromForm } from "../rulesetHouse";
import { rulesetSummary } from "../leagues";
import { rulesetChips } from "@/lib/leagues/view";

const MINE = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const SAVED = { powers: { reset: "3", mirror: "4", burn: "J", skip: "9" }, jokers: 6, fourKindSteal: false, counterEight: true };

/** A stand-in for the saved_rulesets query: one row owned by `owner`. */
function fakeDb(owner: string, row = { id: MINE, name: "  Friday   chaos ", ruleset: SAVED as unknown }) {
  return {
    from: () => {
      const filters: Record<string, string> = {};
      const q = {
        select: () => q,
        eq: (col: string, v: string) => {
          filters[col] = v;
          return q;
        },
        maybeSingle: async () => ({
          data: filters.id === row.id && filters.owner_id === owner ? row : null,
          error: null,
        }),
      };
      return q;
    },
  } as unknown as SupabaseClient;
}

describe("ruleset names", () => {
  it("cleans whitespace and allows 1 to 40 characters", () => {
    expect(cleanRulesetName("  Friday   chaos ")).toBe("Friday chaos");
    expect(rulesetNameProblem("Friday chaos")).toBeNull();
    expect(rulesetNameProblem("   ")).not.toBeNull();
    expect(rulesetNameProblem("x".repeat(RULESET_NAME_MAX + 1))).not.toBeNull();
    expect(rulesetNameProblem(12)).not.toBeNull();
  });
});

describe("customRulesetShapeProblem / toStoredRuleset", () => {
  it("accepts a valid table and refuses broken ones", () => {
    expect(customRulesetShapeProblem(SAVED)).toBeNull();
    expect(customRulesetShapeProblem({ ...SAVED, jokers: 3 })).not.toBeNull();
    expect(customRulesetShapeProblem({ ...SAVED, powers: { reset: "3", mirror: "3" } })).not.toBeNull();
    expect(customRulesetShapeProblem({ ...SAVED, counterEight: "yes" })).not.toBeNull();
    expect(customRulesetShapeProblem(null)).not.toBeNull();
  });
  it("stores only the four fields, counter-eight off without Skip", () => {
    const extra = { ...SAVED, powers: { reset: "2" }, counterEight: true, sneaky: 1 } as never;
    expect(toStoredRuleset(extra)).toEqual({ powers: { reset: "2" }, jokers: 6, fourKindSteal: false, counterEight: false });
  });
  it("sameCustomRuleset ignores counter-eight without a Skip card", () => {
    const a = { powers: { reset: "2" as const }, jokers: 0, fourKindSteal: true, counterEight: true };
    expect(sameCustomRuleset(a, { ...a, counterEight: false })).toBe(true);
    expect(sameCustomRuleset(a, { ...a, jokers: 2 })).toBe(false);
  });
});

describe("configInput with a saved ruleset", () => {
  const custom = presetRuleset("standard");
  it("sends the saved id only for a saved ruleset chosen unchanged", () => {
    const state = { ...DEFAULT_GAME_CONFIG, ruleset: "saved" as const, custom, saved: { id: MINE, name: "Mine" } };
    expect(configInput(state).savedRulesetId).toBe(MINE);
    expect(configInput({ ...state, saved: null }).savedRulesetId).toBeUndefined();
    expect(configInput({ ...state, ruleset: "standard" }).savedRulesetId).toBeUndefined();
    expect(configInput({ ...state, ruleset: "custom" }).savedRulesetId).toBeUndefined();
  });
});

describe("preferred ruleset (DEV-1164)", () => {
  it("preferredBodyProblem accepts exactly { id } with a ruleset id or null", () => {
    expect(preferredBodyProblem({ id: MINE })).toBeNull();
    expect(preferredBodyProblem({ id: null })).toBeNull();
    expect(preferredBodyProblem({ id: "nope" })).not.toBeNull();
    expect(preferredBodyProblem({})).not.toBeNull();
    expect(preferredBodyProblem({ id: MINE, extra: 1 })).not.toBeNull();
    expect(preferredBodyProblem([MINE])).not.toBeNull();
    expect(preferredBodyProblem(null)).not.toBeNull();
  });
  it("rowToSavedRuleset reads the flag (missing or null is false)", () => {
    const row = { id: MINE, name: "Mine", ruleset: presetRuleset("standard") };
    expect(rowToSavedRuleset({ ...row, is_preferred: true })?.preferred).toBe(true);
    expect(rowToSavedRuleset({ ...row, is_preferred: null })?.preferred).toBe(false);
    expect(rowToSavedRuleset(row)?.preferred).toBe(false);
  });
  it("the migration keeps one preferred ruleset per player and runs as the caller", () => {
    const sql = readFileSync(join(process.cwd(), "supabase/migrations/0044_preferred_ruleset.sql"), "utf8");
    expect(sql).toMatch(/create unique index if not exists saved_rulesets_one_preferred\s+on public\.saved_rulesets \(owner_id\) where is_preferred/);
    expect(sql).toMatch(/security invoker/);
    expect(sql).not.toMatch(/security definer/);
    expect(sql).toMatch(/pg_advisory_xact_lock\(hashtext\('saved_rulesets_preferred:' \|\| auth\.uid\(\)::text\)\)/);
    expect(sql).toMatch(/grant execute on function public\.set_preferred_ruleset\(uuid\) to authenticated/);
  });
});

describe("rulesetFromRequest", () => {
  it("plays the owner's saved ruleset under its name, whatever table was sent along", async () => {
    const r = await rulesetFromRequest(fakeDb(OTHER), OTHER, {
      preset: "sa",
      savedRulesetId: MINE,
      powers: { reset: "2" },
      jokers: 0,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const cfg = buildRoomConfig(r.input);
    expect(cfg.powers).toEqual(SAVED.powers);
    expect(cfg.jokers).toBe(6);
    expect(cfg.cards.fourKindSteal).toBe(false);
    expect(cfg.cards.counterEight).toBe(true);
    expect(cfg.name).toBe("Friday chaos");
  });
  it("refuses someone else's saved ruleset (404) and a bad id (422)", async () => {
    const r = await rulesetFromRequest(fakeDb(OTHER), MINE, { preset: "basic", savedRulesetId: MINE });
    expect(r).toMatchObject({ ok: false, status: 404 });
    const bad = await rulesetFromRequest(fakeDb(OTHER), OTHER, { preset: "basic", savedRulesetId: "nope" });
    expect(bad).toMatchObject({ ok: false, status: 422 });
  });
  it("a saved row with a broken ruleset is not found", async () => {
    const db = fakeDb(MINE, { id: MINE, name: "x", ruleset: { powers: { reset: "2", mirror: "2" }, jokers: 0 } });
    expect(await rulesetFromRequest(db, MINE, { preset: "basic", savedRulesetId: MINE })).toMatchObject({ ok: false, status: 404 });
  });
  it("without a saved id: the preset, an optional valid custom table, never a name", async () => {
    const r = await rulesetFromRequest(fakeDb(MINE), MINE, { preset: "basic", powers: { reset: "4" }, jokers: 2, name: "sneaky" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(buildRoomConfig(r.input).name).toBeUndefined();
    expect(await rulesetFromRequest(fakeDb(MINE), MINE, { preset: "x" })).toMatchObject({ ok: false, status: 422 });
    expect(await rulesetFromRequest(fakeDb(MINE), MINE, { preset: "basic", powers: { reset: "4" }, jokers: 3 })).toMatchObject({
      ok: false,
      status: 422,
    });
  });
});

describe("names on tables", () => {
  it("buildRoomConfig keeps a name only with a valid custom table", () => {
    expect(buildRoomConfig({ preset: "basic", name: "x" }).name).toBeUndefined();
    expect(buildRoomConfig({ preset: "basic", powers: { reset: "2" }, jokers: 0, name: "Mine" }).name).toBe("Mine");
  });
  it("rulesetDisplayName and the league chips show the saved name, else the kind", () => {
    const named = buildRoomConfig({ preset: "basic", powers: { reset: "2" }, jokers: 0, name: "Mine" });
    expect(rulesetDisplayName(named)).toBe("Mine");
    expect(rulesetDisplayName(buildRoomConfig({ preset: "sa" }))).toBe("Advanced");
    expect(rulesetChips(rulesetSummary(named))[0]).toBe("Mine");
    const custom = buildRoomConfig({ preset: "basic", powers: { reset: "2" }, jokers: 0 });
    expect(rulesetSummary(custom).preset).toBe("custom");
    expect(rulesetChips(rulesetSummary(custom))[0]).toBe("Custom rules");
    expect(rulesetChips(rulesetSummary(buildRoomConfig({ preset: "sa" })))[0]).toBe("Advanced rules");
  });
  it("rulesetLine sums a table up", () => {
    expect(rulesetLine(presetRuleset("standard"))).toBe("Reset 2 · Mirror 5 · Lower-than 7 · Burn 10 · No jokers");
  });
});

describe("prisonForTable (DEV-1282)", () => {
  const house = houseFromForm({ slap: true, tableLock: false, noSafetyNet: true });

  it("without a house returns the request's prison object as before", () => {
    expect(prisonForTable(undefined, { slap: true })).toEqual({ slap: true });
    expect(prisonForTable(undefined, undefined)).toBeUndefined();
    expect(prisonForTable(undefined, null)).toBeUndefined();
  });
  it("with a house the house rules win and only the level comes from the request", () => {
    const p = prisonForTable(house, { slap: false, tableLock: true, noSafetyNet: false }) as Record<string, boolean>;
    expect(p.slap).toBe(true);
    expect(p.tableLock).toBe(false);
    expect(p.noSafetyNet).toBe(false);
    for (const k of HOUSE_PRISON_KEYS) expect(p[k]).toBe(house.prison[k]);
  });
  it("with a house and no request prison the level is beginner", () => {
    const p = prisonForTable(house, undefined) as Record<string, boolean>;
    expect(p.noSafetyNet).toBe(false);
    expect(p.slap).toBe(true);
  });
  it("takes an expert level from the request", () => {
    const p = prisonForTable(house, { noSafetyNet: true }) as Record<string, boolean>;
    expect(p.noSafetyNet).toBe(true);
  });
});

describe("rulesetFromRequest with a house (DEV-1282)", () => {
  it("returns the saved ruleset's house on the saved-id path only", async () => {
    const house = houseFromForm({ slap: true, tableLock: true, noSafetyNet: true });
    const db = fakeDb(MINE, { id: MINE, name: "House", ruleset: { ...SAVED, house } as unknown });
    const r = await rulesetFromRequest(db, MINE, { preset: "basic", savedRulesetId: MINE });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.house).toEqual(house);
    const plain = await rulesetFromRequest(fakeDb(MINE), MINE, { preset: "basic", savedRulesetId: MINE });
    expect(plain.ok && plain.house).toBeFalsy();
    const custom = await rulesetFromRequest(fakeDb(MINE), MINE, { preset: "basic" });
    expect(custom.ok && custom.house).toBeFalsy();
  });
});
