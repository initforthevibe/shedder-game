import { describe, expect, it } from "vitest";
import { advancedConfig, rulesetProblem, standardConfig } from "@/engine";
import { buildRoomConfig } from "../config";
import { tableLevel } from "../tableLevel";
import {
  POWER_INFO,
  rulesetHouseLine,
  analyticsRuleset,
  assignPower,
  dropMissingSaved,
  editCopy,
  configInput,
  configStateOf,
  loadCustom,
  pickRuleset,
  pickSaved,
  preferredOf,
  presetRuleset,
  rulesetTouched,
  savedRulesetIdOf,
  withPreferred,
  setStealing,
  stealingOf,
  DEFAULT_GAME_CONFIG,
  rulesetChoiceOf,
  rulesetInput,
  startingRank,
  customRulesetShapeProblem,
  toStoredRuleset,
  sameCustomRuleset,
  setHouseRule,
  setLevel,
  packageOf,
  type GameConfigState,
} from "../customRuleset";

describe("presetRuleset", () => {
  it("Standard: 2 reset, 5 mirror, 7 lower-than, 10 burn, no jokers, steal on", () => {
    expect(presetRuleset("standard")).toEqual({
      powers: { reset: "2", mirror: "5", under: "7", burn: "10" },
      jokers: 0,
      fourKindSteal: true,
      counterEight: false,
    });
  });
  it("Advanced adds 8 skip, Q reverse, A nominate, 2 jokers and counter-eight", () => {
    const a = presetRuleset("advanced");
    expect(a.powers).toEqual({ reset: "2", mirror: "5", under: "7", burn: "10", skip: "8", reverse: "Q", nominate: "A" });
    expect(a.jokers).toBe(2);
    expect(a.counterEight).toBe(true);
  });
});

describe("assignPower", () => {
  const std = presetRuleset("standard").powers;
  it("moves a power to a free rank", () => {
    expect(assignPower(std, "mirror", "3")).toEqual({ reset: "2", mirror: "3", under: "7", burn: "10" });
  });
  it("swaps with the power already on that rank (one power per rank)", () => {
    const next = assignPower(std, "mirror", "7");
    expect(next.mirror).toBe("7");
    expect(next.under).toBe("5");
  });
  it("taking a rank from another power while this one was off sends the other one off", () => {
    const next = assignPower(std, "skip", "7");
    expect(next.skip).toBe("7");
    expect(next.under).toBeUndefined();
  });
  it("Off removes the power", () => {
    expect(assignPower(std, "reset", null)).toEqual({ mirror: "5", under: "7", burn: "10" });
  });
  it("never leaves two powers on one rank, whatever the sequence", () => {
    let m = presetRuleset("advanced").powers;
    const ranks = ["2", "3", "5", "7", "8", "10", "Q", "A", "K"] as const;
    const ids = Object.keys(POWER_INFO) as (keyof typeof POWER_INFO)[];
    for (let i = 0; i < 60; i++) {
      m = assignPower(m, ids[i % ids.length], i % 5 === 0 ? null : ranks[(i * 7) % ranks.length]);
      const used = Object.values(m);
      expect(new Set(used).size).toBe(used.length);
      expect(rulesetProblem(m, 2)).toBeNull();
    }
  });
});

describe("startingRank", () => {
  it("is the 3 in Standard and Advanced", () => {
    expect(startingRank(presetRuleset("standard").powers)).toBe("3");
    expect(startingRank(presetRuleset("advanced").powers)).toBe("3");
  });
  it("moves up when the 3 has a power (mirror on 3 makes the 4 start)", () => {
    expect(startingRank({ reset: "2", mirror: "3", burn: "10" })).toBe("4");
  });
  it("a 2 without a power is the lowest card", () => {
    expect(startingRank({ mirror: "5", burn: "10" })).toBe("2");
  });
});

describe("rulesetChoiceOf", () => {
  it("names the presets and anything else Custom", () => {
    expect(rulesetChoiceOf(standardConfig(1))).toBe("standard");
    expect(rulesetChoiceOf(advancedConfig(1))).toBe("advanced");
    expect(rulesetChoiceOf({ ...standardConfig(1), jokers: 4 })).toBe("custom");
    expect(rulesetChoiceOf({ ...standardConfig(1), powers: { reset: "2", mirror: "3", under: "7", burn: "10" } })).toBe("custom");
    expect(rulesetChoiceOf(null)).toBe("standard");
  });
  it("ignores steal flags", () => {
    expect(rulesetChoiceOf({ ...standardConfig(1), cards: { fourKindSteal: false, counterEight: false } })).toBe("standard");
    expect(rulesetChoiceOf({ ...advancedConfig(1), cards: { fourKindSteal: false, counterEight: false } })).toBe("advanced");
  });
  it("reads old stored rulesets (switches, no powers)", () => {
    const oldSa = { deckCount: 1, cards: { mirror5: true, under7: true, skip8: true, reverseQ: true, nominateA: true, joker: true, fourKindSteal: true, counterEight: true } };
    expect(rulesetChoiceOf(oldSa as never)).toBe("advanced");
  });
});

describe("rulesetInput", () => {
  it("Standard sends the basic preset with the Stealing flags", () => {
    expect(rulesetInput("standard", presetRuleset("advanced"), false)).toEqual({
      preset: "basic",
      cards: { fourKindSteal: false, counterEight: false },
    });
  });
  it("Custom builds the exact table it shows", () => {
    const custom = { powers: { reset: "3", mirror: "4", burn: "J", skip: "9" } as const, jokers: 6, fourKindSteal: false, counterEight: true };
    const cfg = buildRoomConfig({ ...rulesetInput("custom", { ...custom, powers: { ...custom.powers } }, false), turnSeconds: 0 });
    expect(cfg.powers).toEqual(custom.powers);
    expect(cfg.jokers).toBe(6);
    expect(cfg.cards.fourKindSteal).toBe(false);
    expect(cfg.cards.counterEight).toBe(false);
    expect(rulesetChoiceOf(cfg)).toBe("custom");
  });
  it("counter-eight is off without a Skip rank", () => {
    const input = rulesetInput("custom", { powers: { reset: "2" }, jokers: 0, fourKindSteal: true, counterEight: true }, true);
    expect(input.cards?.counterEight).toBe(false);
  });
});

describe("configStateOf (the lobby table editor's starting point)", () => {
  const roundTrip = (stored: ReturnType<typeof buildRoomConfig>) => buildRoomConfig(configInput(configStateOf(stored)));

  it("Standard, Advanced and a Custom table come back as the same table", () => {
    const standard = buildRoomConfig({ preset: "basic", turnSeconds: 30 });
    const advanced = buildRoomConfig({ preset: "sa", turnSeconds: 0, prison: { noSafetyNet: true, slap: true } });
    const custom = buildRoomConfig({
      preset: "basic",
      powers: { reset: "3", burn: "9", skip: "J" },
      jokers: 4,
      cards: { fourKindSteal: true, counterEight: true },
      turnSeconds: 120,
    });
    for (const stored of [standard, advanced, custom]) expect(roundTrip(stored)).toEqual(stored);
  });

  it("reads the choice, the timer and the house rules", () => {
    const state = configStateOf(buildRoomConfig({ preset: "sa", turnSeconds: 0, prison: { noSafetyNet: true } }));
    expect(state.ruleset).toBe("custom");
    expect(state.turnSeconds).toBe(0);
    expect(state.prison.noSafetyNet).toBe(true);
    expect(state.saved).toBeNull();
  });

  it("opens a named saved table as an unsaved Custom one", () => {
    const stored = buildRoomConfig({ preset: "basic", powers: { reset: "3", burn: "9" }, jokers: 1, name: "Mine" });
    const state = configStateOf(stored);
    expect(state.ruleset).toBe("custom");
    expect(state.saved).toBeNull();
    expect(state.custom?.powers).toEqual({ reset: "3", burn: "9" });
  });

  it("falls back to the defaults for an old room without a ruleset", () => {
    expect(configStateOf(null).ruleset).toBe("standard");
    expect(configStateOf({} as never).turnSeconds).toBe(60);
  });
});

describe("Stealing in the setup state (DEV-1003)", () => {
  it("configInput sends Stealing off by default", () => {
    expect(configInput(DEFAULT_GAME_CONFIG).cards).toEqual({ fourKindSteal: false, counterEight: false });
  });
  it("Standard with Stealing sends four-kind on, counter off", () => {
    expect(rulesetInput("standard", presetRuleset("standard"), true).cards).toEqual({ fourKindSteal: true, counterEight: false });
  });
  it("Custom without Skip never sends counter-eight", () => {
    expect(rulesetInput("custom", presetRuleset("standard"), true).cards?.counterEight).toBe(false);
  });
  it("Custom with Skip and Stealing sends both", () => {
    expect(rulesetInput("custom", presetRuleset("advanced"), true).cards).toEqual({ fourKindSteal: true, counterEight: true });
  });
  it("switching ruleset keeps stealing", () => {
    const base = { ...DEFAULT_GAME_CONFIG, stealing: true };
    expect(configInput({ ...base, ruleset: "custom", custom: presetRuleset("standard") }).cards?.fourKindSteal).toBe(true);
    expect(configInput({ ...base, ruleset: "standard" }).cards?.fourKindSteal).toBe(true);
  });
  it("setStealing clears a loaded saved ruleset", () => {
    const state = { ...DEFAULT_GAME_CONFIG, ruleset: "custom" as const, custom: presetRuleset("standard"), saved: { id: "s1", name: "X" } };
    const next = setStealing(state, true);
    expect(next.stealing).toBe(true);
    expect(next.saved).toBeNull();
    expect(configInput(next)).not.toHaveProperty("savedRulesetId");
  });
  it("loadCustom takes Stealing from the ruleset", () => {
    expect(loadCustom(DEFAULT_GAME_CONFIG, presetRuleset("advanced"), null).stealing).toBe(true);
    expect(loadCustom(DEFAULT_GAME_CONFIG, { ...presetRuleset("standard"), fourKindSteal: false }, null).stealing).toBe(false);
  });
  it("old Advanced room round-trips through Change the table", () => {
    const room = buildRoomConfig({ preset: "sa" });
    const state = configStateOf(room);
    expect(state.ruleset).toBe("custom");
    expect(state.stealing).toBe(true);
    const back = buildRoomConfig(configInput(state));
    expect(back.powers).toEqual(room.powers);
    expect(back.jokers).toEqual(room.jokers);
    expect(back.cards).toEqual(room.cards);
  });
  it("old Standard room round-trips", () => {
    const room = buildRoomConfig({ preset: "basic" });
    const state = configStateOf(room);
    expect(state.ruleset).toBe("standard");
    expect(state.stealing).toBe(true);
    const back = buildRoomConfig(configInput(state));
    expect(back.powers).toEqual(room.powers);
    expect(back.jokers).toEqual(room.jokers);
    expect(back.cards).toEqual(room.cards);
  });
  it("an old Custom room with split steal flags keeps exactly those flags after an unrelated edit", () => {
    const room = buildRoomConfig({
      preset: "basic",
      powers: { reset: "2", mirror: "5", under: "7", burn: "10", skip: "8" },
      jokers: 0,
      cards: { fourKindSteal: true, counterEight: false },
      turnSeconds: 60,
    });
    const state = configStateOf(room);
    expect(state.ruleset).toBe("custom");
    expect(state.stealing).toBe(true);
    const back = buildRoomConfig(configInput({ ...state, turnSeconds: 30 }));
    expect(back.cards).toEqual({ fourKindSteal: true, counterEight: false });
    expect(back.powers).toEqual(room.powers);
    expect(back.timers.turnMs).toBe(30000);
  });
  it("the other split (counter-eight only) also survives an unrelated edit", () => {
    const room = buildRoomConfig({
      preset: "basic",
      powers: { reset: "2", burn: "10", skip: "8" },
      jokers: 0,
      cards: { fourKindSteal: false, counterEight: true },
    });
    const back = buildRoomConfig(configInput({ ...configStateOf(room), turnSeconds: 0 }));
    expect(back.cards).toEqual({ fourKindSteal: false, counterEight: true });
  });
  it("switching Stealing off then on gives both flags on (with Skip)", () => {
    const room = buildRoomConfig({
      preset: "basic",
      powers: { reset: "2", mirror: "5", under: "7", burn: "10", skip: "8" },
      jokers: 0,
      cards: { fourKindSteal: true, counterEight: false },
    });
    const off = setStealing(configStateOf(room), false);
    expect(off.custom).toMatchObject({ fourKindSteal: false, counterEight: false });
    expect(buildRoomConfig(configInput(off)).cards).toEqual({ fourKindSteal: false, counterEight: false });
    const on = setStealing(off, true);
    expect(on.custom).toMatchObject({ fourKindSteal: true, counterEight: true });
    expect(buildRoomConfig(configInput(on)).cards).toEqual({ fourKindSteal: true, counterEight: true });
  });
  it("rulesetInput sends a Custom table's own flags when they agree with Stealing, else sets both", () => {
    const split = { powers: { reset: "2", skip: "8" } as const, jokers: 0, fourKindSteal: true, counterEight: false };
    expect(rulesetInput("custom", { ...split, powers: { ...split.powers } }, true).cards).toEqual({ fourKindSteal: true, counterEight: false });
    expect(rulesetInput("custom", { ...split, powers: { ...split.powers } }, false).cards).toEqual({ fourKindSteal: false, counterEight: false });
    const none = { ...split, powers: { ...split.powers }, fourKindSteal: false };
    expect(rulesetInput("custom", none, true).cards).toEqual({ fourKindSteal: true, counterEight: true });
  });
  it("setStealing and loadCustom keep any extra fields of a form state (the league form)", () => {
    const league = { name: "L", custom: presetRuleset("standard"), saved: { id: "s", name: "S" }, stealing: false };
    const next = setStealing(league, true);
    expect(next.name).toBe("L");
    expect(next.saved).toBeNull();
    expect(next.custom?.fourKindSteal).toBe(true);
    const loaded = loadCustom(league, presetRuleset("advanced"), null);
    expect(loaded.name).toBe("L");
    expect(loaded.stealing).toBe(true);
  });
  it("a new Custom table with Stealing on gets counter-eight once a Skip card is added", () => {
    const addSkip = (st: typeof DEFAULT_GAME_CONFIG) => ({ ...st, custom: { ...st.custom!, powers: { ...st.custom!.powers, skip: "8" as const } } });
    // Stealing switched on first (on Standard), then Custom picked.
    const a = pickRuleset(setStealing(DEFAULT_GAME_CONFIG, true), "custom");
    expect(configInput(addSkip(a)).cards).toEqual({ fourKindSteal: true, counterEight: true });
    // Custom picked first, Stealing switched on before Skip exists.
    const b = setStealing(pickRuleset(DEFAULT_GAME_CONFIG, "custom"), true);
    expect(configInput(b).cards).toEqual({ fourKindSteal: true, counterEight: false });
    expect(configInput(addSkip(b)).cards).toEqual({ fourKindSteal: true, counterEight: true });
    // Stealing off: nothing steals, with or without Skip.
    expect(configInput(addSkip(pickRuleset(DEFAULT_GAME_CONFIG, "custom"))).cards).toEqual({ fourKindSteal: false, counterEight: false });
  });
  it("pickRuleset seeds Custom from Standard once and keeps an existing Custom table", () => {
    const a = pickRuleset(DEFAULT_GAME_CONFIG, "custom");
    expect(a.ruleset).toBe("custom");
    expect(a.custom?.powers).toEqual(presetRuleset("standard").powers);
    const kept = { ...a, custom: { ...a.custom!, jokers: 4 } };
    expect(pickRuleset(pickRuleset(kept, "standard"), "custom").custom?.jokers).toBe(4);
  });
  it("mixed old flags read as Stealing on", () => {
    expect(stealingOf({ fourKindSteal: false, counterEight: true })).toBe(true);
  });

  describe("a loaded table without Skip, Stealing on, then Skip added (final review finding)", () => {
    const addSkip = <T extends { custom: typeof DEFAULT_GAME_CONFIG.custom }>(st: T): T => ({
      ...st,
      saved: null,
      custom: { ...st.custom!, powers: { ...st.custom!.powers, skip: "8" as const } },
    });
    // How a saved or marketplace table without Skip is stored: counter-eight stripped, steal on.
    const stored = { ...presetRuleset("standard"), fourKindSteal: true, counterEight: false };

    it("a saved or marketplace table gets counter-eight with Stealing", () => {
      const loaded = { ...loadCustom(DEFAULT_GAME_CONFIG, stored, { id: "s1", name: "Mine" }), ruleset: "custom" as const };
      expect(loaded.stealing).toBe(true);
      expect(configInput(addSkip(loaded)).cards).toEqual({ fourKindSteal: true, counterEight: true });
    });
    it("an old Standard room opened in Change the table does too", () => {
      const state = pickRuleset(configStateOf(buildRoomConfig({ preset: "basic" })), "custom");
      expect(state.stealing).toBe(true);
      expect(configInput(addSkip(state)).cards).toEqual({ fourKindSteal: true, counterEight: true });
    });
    it("loading it unchanged still sends the same table (and the saved id)", () => {
      const loaded = { ...loadCustom(DEFAULT_GAME_CONFIG, stored, { id: "s1", name: "Mine" }), ruleset: "saved" as const };
      expect(configInput(loaded)).toMatchObject({ savedRulesetId: "s1", cards: { fourKindSteal: true, counterEight: false } });
    });
    it("a stored counter-eight-only table without Skip opens with Stealing off and gains nothing", () => {
      const room = buildRoomConfig({
        preset: "basic",
        powers: { reset: "2", burn: "10" },
        jokers: 0,
        cards: { fourKindSteal: false, counterEight: true },
      });
      const state = configStateOf(room);
      expect(state.stealing).toBe(false);
      expect(buildRoomConfig(configInput({ ...state, turnSeconds: 30 })).cards).toEqual({ fourKindSteal: false, counterEight: false });
    });
  });
});

describe("Saved choice and the preferred ruleset (DEV-1164)", () => {
  const advanced = { id: "a1", name: "Advanced", ruleset: presetRuleset("advanced") };
  const chaos = { id: "c1", name: "Friday chaos", ruleset: { ...presetRuleset("standard"), jokers: 4, fourKindSteal: false } };

  it("Saved picks the preferred ruleset, else the first; nothing with an empty list", () => {
    expect(pickRuleset(DEFAULT_GAME_CONFIG, "saved", [advanced, { ...chaos, preferred: true }]).saved).toMatchObject({ id: "c1", name: "Friday chaos" });
    const first = pickRuleset(DEFAULT_GAME_CONFIG, "saved", [advanced, chaos]);
    expect(first.ruleset).toBe("saved");
    expect(first.saved).toMatchObject({ id: "a1", name: "Advanced" });
    expect(first.custom?.jokers).toBe(2);
    expect(first.stealing).toBe(true);
    expect(pickRuleset(DEFAULT_GAME_CONFIG, "saved", [])).toEqual(DEFAULT_GAME_CONFIG);
  });

  it("picking Saved again keeps the chosen one", () => {
    const state = pickSaved(DEFAULT_GAME_CONFIG, chaos);
    expect(pickRuleset(state, "saved", [advanced, chaos]).saved?.id).toBe("c1");
  });

  it("a saved choice sends its id and name; Edit a copy is an unsaved copy, the Custom card the old draft", () => {
    const state = pickSaved(DEFAULT_GAME_CONFIG, advanced);
    expect(configInput(state)).toMatchObject({ savedRulesetId: "a1", name: "Advanced", jokers: 2 });
    const copy = editCopy(state);
    expect(copy.ruleset).toBe("custom");
    expect(copy.saved).toBeNull();
    expect(copy.custom).toEqual(state.custom);
    const card = pickRuleset(state, "custom");
    expect(card.custom).toEqual({ ...presetRuleset("standard"), fourKindSteal: false, counterEight: false });
    expect(configInput(card)).not.toHaveProperty("savedRulesetId");
    expect(configInput(copy)).not.toHaveProperty("savedRulesetId");
    expect(configInput(copy)).not.toHaveProperty("name");
    expect(pickRuleset(state, "standard").saved).toBeNull();
  });

  it("changing Stealing on a saved choice makes it an unsaved Custom table with the same cards", () => {
    const state = pickSaved(DEFAULT_GAME_CONFIG, advanced);
    const next = setStealing(state, false);
    expect(next.ruleset).toBe("custom");
    expect(next.saved).toBeNull();
    expect(next.custom?.powers).toEqual(advanced.ruleset.powers);
    expect(next.stealing).toBe(false);
  });

  it("a saved table plays the same cards as the saved ruleset, under its name", () => {
    const room = buildRoomConfig(configInput(pickSaved(DEFAULT_GAME_CONFIG, chaos)));
    expect(room.jokers).toBe(4);
    expect(room.name).toBe("Friday chaos");
    expect(room.cards.fourKindSteal).toBe(false);
  });

  it("withPreferred opens on the preferred ruleset and leaves level, timer and house rules alone", () => {
    const base = { ...DEFAULT_GAME_CONFIG, turnSeconds: 30, prison: { noSafetyNet: true } };
    const next = withPreferred(base, [advanced, { ...chaos, preferred: true }]);
    expect(next.ruleset).toBe("saved");
    expect(next.saved?.id).toBe("c1");
    expect(next.turnSeconds).toBe(30);
    expect(next.prison).toEqual({ noSafetyNet: true });
    expect(preferredOf([advanced, chaos])).toBeNull();
  });

  it("withPreferred without a preference keeps Standard and undoes a stale guess", () => {
    expect(withPreferred(DEFAULT_GAME_CONFIG, [advanced])).toEqual(DEFAULT_GAME_CONFIG);
    const guessed = pickSaved(DEFAULT_GAME_CONFIG, advanced);
    const back = withPreferred(guessed, [advanced]);
    expect(back.ruleset).toBe("standard");
    expect(back.saved).toBeNull();
    expect(withPreferred(guessed, [])).toMatchObject({ ruleset: "standard" });
  });

  it("rulesetTouched sees ruleset, table and Stealing changes only", () => {
    const s = pickSaved(DEFAULT_GAME_CONFIG, advanced);
    expect(rulesetTouched(s, { ...s, turnSeconds: 90 } as typeof s)).toBe(false);
    expect(rulesetTouched(s, pickRuleset(s, "standard"))).toBe(true);
    expect(rulesetTouched(s, pickSaved(s, chaos))).toBe(true);
    expect(rulesetTouched(s, setStealing(s, false))).toBe(true);
  });

  it("savedRulesetIdOf and analytics for Saved", () => {
    expect(savedRulesetIdOf({ ruleset: "custom", saved: { id: "x" } })).toBeUndefined();
    expect(savedRulesetIdOf({ ruleset: "saved", saved: { id: "x" } })).toBe("x");
    expect(analyticsRuleset("saved")).toBe("custom");
  });
});

describe("leaving Saved restores what was there (DEV-1164 review)", () => {
  const stealer = { id: "a1", name: "Advanced", ruleset: presetRuleset("advanced"), preferred: true };
  const other = { id: "o1", name: "Other", ruleset: { ...presetRuleset("standard"), jokers: 4 } };

  it("a preferred ruleset with Stealing on does not leave Stealing on in Standard", () => {
    const opened = withPreferred(DEFAULT_GAME_CONFIG, [stealer]);
    expect(opened.stealing).toBe(true);
    const standard = pickRuleset(opened, "standard");
    expect(standard.stealing).toBe(false);
    expect(configInput(standard).cards).toEqual({ fourKindSteal: false, counterEight: false });
  });

  it("a look at Saved keeps a Custom draft and its Stealing", () => {
    const draft = { ...pickRuleset(DEFAULT_GAME_CONFIG, "custom"), custom: { ...presetRuleset("standard"), jokers: 6 } };
    const back = pickRuleset(pickSaved(draft, stealer), "custom");
    expect(back.custom?.jokers).toBe(6);
    expect(back.stealing).toBe(false);
    expect(back.saved).toBeNull();
    // Switching between saved rulesets keeps the draft too.
    const viaTwo = pickRuleset(pickSaved(pickSaved(draft, stealer), other), "custom");
    expect(viaTwo.custom?.jokers).toBe(6);
  });

  it("Edit a copy keeps the saved table as an unsaved Custom one", () => {
    const copy = editCopy(pickSaved(DEFAULT_GAME_CONFIG, other));
    expect(copy.ruleset).toBe("custom");
    expect(copy.saved).toBeNull();
    expect(copy.custom?.jokers).toBe(4);
    expect(configInput(copy)).not.toHaveProperty("savedRulesetId");
  });

  it("Saved reopens on the ruleset picked last", () => {
    const s = pickRuleset(pickSaved(DEFAULT_GAME_CONFIG, other), "standard");
    expect(pickRuleset(s, "saved", [stealer, other]).saved?.id).toBe("o1");
  });

  it("dropMissingSaved turns a saved ruleset gone from the list into an unsaved copy", () => {
    const s = pickSaved(DEFAULT_GAME_CONFIG, other);
    expect(dropMissingSaved(s, [other])).toBe(s);
    const gone = dropMissingSaved(s, [stealer]);
    expect(gone.ruleset).toBe("custom");
    expect(gone.saved).toBeNull();
    expect(gone.custom?.jokers).toBe(4);
    expect(dropMissingSaved(DEFAULT_GAME_CONFIG, [])).toBe(DEFAULT_GAME_CONFIG);
  });
});

describe("house on a stored ruleset (DEV-1282)", () => {
  const base = presetRuleset("standard");
  const house = {
    prison: { slap: true, reverseOnDoubles: false, shaming: false, losersTax: false, tenOnLow: false, tableLock: true },
    level: "expert" as const,
  };

  it("shape accepts a ruleset with and without house, rejects a bad house", () => {
    expect(customRulesetShapeProblem(base)).toBeNull();
    expect(customRulesetShapeProblem({ ...base, house })).toBeNull();
    expect(customRulesetShapeProblem({ ...base, house: { ...house, level: "pro" } })).not.toBeNull();
    expect(customRulesetShapeProblem({ ...base, house: "x" })).not.toBeNull();
  });

  it("toStoredRuleset keeps house when present and omits the key when absent", () => {
    expect(toStoredRuleset({ ...base, house }).house).toEqual(house);
    expect("house" in toStoredRuleset(base)).toBe(false);
  });

  it("an old ruleset is not the same as one with an all-off house", () => {
    const allOff = { ...house, prison: { ...house.prison, slap: false, tableLock: false }, level: "beginner" as const };
    expect(sameCustomRuleset(base, { ...base, house: allOff })).toBe(false);
    expect(sameCustomRuleset({ ...base, house }, { ...base, house })).toBe(true);
  });
});

describe("the setup keeps and saves the package (DEV-1282)", () => {
  const house = {
    prison: { slap: true, reverseOnDoubles: false, shaming: false, losersTax: false, tenOnLow: false, tableLock: true },
    level: "expert" as const,
  };
  const old = { id: "o1", name: "Old", ruleset: presetRuleset("standard") };
  const pkg = { id: "p1", name: "Packaged", ruleset: { ...presetRuleset("standard"), house } };

  it("picking an old saved ruleset leaves prison unchanged and is not packaged", () => {
    const start: GameConfigState = { ...DEFAULT_GAME_CONFIG, prison: { shaming: true } };
    const s = pickSaved(start, old);
    expect(s.prison).toEqual({ shaming: true });
    expect(s.saved?.packaged).toBe(false);
  });

  it("picking a packaged one sets every house key and the level", () => {
    const s = pickSaved<GameConfigState>({ ...DEFAULT_GAME_CONFIG, prison: { shaming: true } }, pkg);
    expect(s.prison.slap).toBe(true);
    expect(s.prison.tableLock).toBe(true);
    expect(s.prison.shaming).toBe(false);
    expect(s.prison.noSafetyNet).toBe(true);
    expect(s.saved?.packaged).toBe(true);
  });

  it("loadCustom from the marketplace (no saved) applies the house", () => {
    const s = loadCustom(DEFAULT_GAME_CONFIG, pkg.ruleset, null);
    expect(s.saved).toBeNull();
    expect(s.prison.slap).toBe(true);
    expect(s.prison.noSafetyNet).toBe(true);
  });

  it("setLevel keeps a packaged saved choice and its id", () => {
    const s = setLevel(pickSaved(DEFAULT_GAME_CONFIG, pkg), "beginner");
    expect(s.ruleset).toBe("saved");
    expect(savedRulesetIdOf(s)).toBe("p1");
    expect(s.prison.noSafetyNet).toBe(false);
  });

  it("setHouseRule on a packaged saved choice makes an unsaved Custom copy and keeps the level", () => {
    const s = setHouseRule(pickSaved(DEFAULT_GAME_CONFIG, pkg), "shaming", true);
    expect(s.ruleset).toBe("custom");
    expect(s.saved).toBeNull();
    expect(savedRulesetIdOf(s)).toBeUndefined();
    expect(s.prison.shaming).toBe(true);
    expect(s.prison.noSafetyNet).toBe(true);
  });

  it("setHouseRule on an old saved choice keeps it saved", () => {
    const s = setHouseRule(pickSaved(DEFAULT_GAME_CONFIG, old), "shaming", true);
    expect(s.ruleset).toBe("saved");
    expect(s.saved?.id).toBe("o1");
    expect(s.prison.shaming).toBe(true);
  });

  it("packageOf round-trips through the shape check and carries the house", () => {
    const s = pickSaved(DEFAULT_GAME_CONFIG, pkg);
    const out = packageOf(s);
    expect(customRulesetShapeProblem(out)).toBeNull();
    expect(out.house).toEqual(house);
    expect(packageOf(DEFAULT_GAME_CONFIG).house?.level).toBe("beginner");
  });

  it("rulesetTouched ignores prison-only and level-only changes", () => {
    const a = DEFAULT_GAME_CONFIG;
    expect(rulesetTouched(a, setLevel(a, "expert"))).toBe(false);
    expect(rulesetTouched(a, setHouseRule(a, "slap", true))).toBe(false);
  });

  it("leaving Saved brings back the house rules and level the form had before", () => {
    const start: GameConfigState = { ...DEFAULT_GAME_CONFIG, prison: { slap: false } };
    const saved = pickSaved(start, pkg);
    expect(saved.prison.slap).toBe(true);
    expect(saved.prison.noSafetyNet).toBe(true);
    const back = pickRuleset(saved, "standard");
    expect(back.prison.slap).toBe(false);
    expect(back.prison.noSafetyNet).toBeFalsy();
    expect(tableLevel(back)).toBe("beginner");
    // Switching between saved rulesets keeps the original form, and editCopy keeps the saved table's prison.
    expect(pickRuleset(pickSaved(saved, old), "custom").prison.slap).toBe(false);
    expect(editCopy(saved).prison.slap).toBe(true);
  });
});

describe("rulesetHouseLine", () => {
  it("is null for a ruleset with no house, and reads Stealing from the steal flags otherwise", () => {
    const base = presetRuleset("standard");
    expect(rulesetHouseLine({ ...base, house: undefined })).toBeNull();
    const house = { level: "beginner" as const, prison: {} } as never;
    expect(rulesetHouseLine({ ...base, fourKindSteal: true, house })).toBe("Stealing · Beginner");
    expect(rulesetHouseLine({ ...base, fourKindSteal: false, counterEight: false, house })).toBe("No house rules · Beginner");
  });
});
