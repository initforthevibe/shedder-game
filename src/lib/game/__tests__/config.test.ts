import { describe, it, expect } from "vitest";
import { buildRoomConfig, customRulesetProblem, maxPlayers, oneDeck, MAX_PLAYERS, TOO_MANY_PLAYERS_MESSAGE, PRISON_RULE_KEY, type RoomConfigInput } from "../config";
import { basicConfig, southAfricanConfig, tableLocked } from "@/engine";
import { DEFAULT_GAME_CONFIG, configInput } from "../customRuleset";

describe("PRISON_RULE_KEY", () => {
  it("every prison-toggle key is a real engine key that actually flips the config (no silent no-op)", () => {
    const enginePrisonKeys = Object.keys(basicConfig(1).prison);
    for (const key of Object.values(PRISON_RULE_KEY)) {
      expect(enginePrisonKeys).toContain(key); // survives buildRoomConfig's filterToKnownKeys
      const cfg = buildRoomConfig({ preset: "basic", deckCount: 1, prison: { [key]: true } });
      expect(cfg.prison[key]).toBe(true); // the checkbox actually enables the rule
    }
  });
});

describe("buildRoomConfig", () => {
  describe("basic preset expansion", () => {
    it("produces the same cards as basicConfig for preset=basic deckCount=1", () => {
      const result = buildRoomConfig({ preset: "basic", deckCount: 1 });
      expect(result.cards).toEqual(basicConfig(1).cards);
    });

    it("produces the same prison as basicConfig for preset=basic deckCount=1", () => {
      const result = buildRoomConfig({ preset: "basic", deckCount: 1 });
      expect(result.prison).toEqual(basicConfig(1).prison);
    });

    it("defaults turnMs to 60000 when turnSeconds is omitted", () => {
      const result = buildRoomConfig({ preset: "basic", deckCount: 1 });
      expect(result.timers.turnMs).toBe(60000);
    });

    it("always builds one deck, ignoring a requested deckCount of 2", () => {
      for (const preset of ["basic", "sa"] as const) {
        const two = buildRoomConfig({ preset, deckCount: 2 });
        expect(two.deckCount).toBe(1);
        expect(two).toEqual(buildRoomConfig({ preset, deckCount: 1 }));
        expect(two).toEqual(buildRoomConfig({ preset }));
      }
    });
  });

  describe("sa preset", () => {
    it("puts skip on the 8, reverse on the Q, nominate on the A, and two jokers in play", () => {
      const result = buildRoomConfig({ preset: "sa", deckCount: 1 });
      expect(result.powers).toMatchObject({ skip: "8", reverse: "Q", nominate: "A" });
      expect(result.jokers).toBe(2);
    });

    it("matches southAfricanConfig cards exactly", () => {
      const result = buildRoomConfig({ preset: "sa", deckCount: 1 });
      expect(result.cards).toEqual(southAfricanConfig(1).cards);
    });
  });

  describe("timer clamping", () => {
    it("accepts turnSeconds=0 (no turn timer)", () => {
      const result = buildRoomConfig({ preset: "basic", deckCount: 1, turnSeconds: 0 });
      expect(result.timers.turnMs).toBe(0);
    });

    it("clamps turnSeconds=9999 to 300000ms (max 300s)", () => {
      const result = buildRoomConfig({ preset: "basic", deckCount: 1, turnSeconds: 9999 });
      expect(result.timers.turnMs).toBe(300000);
    });

    it("clamps negative turnSeconds to 0", () => {
      const result = buildRoomConfig({ preset: "basic", deckCount: 1, turnSeconds: -5 });
      expect(result.timers.turnMs).toBe(0);
    });

    it("truncates fractional turnSeconds", () => {
      const result = buildRoomConfig({ preset: "basic", deckCount: 1, turnSeconds: 45.9 });
      expect(result.timers.turnMs).toBe(45000);
    });

    it("truncates fractional 0.9 to 0", () => {
      const result = buildRoomConfig({ preset: "basic", deckCount: 1, turnSeconds: 0.9 });
      expect(result.timers.turnMs).toBe(0);
    });
  });

  describe("fixed window timers always set", () => {
    it("always sets slapMs to 3000 regardless of input", () => {
      const result = buildRoomConfig({ preset: "basic", deckCount: 1 });
      expect(result.timers.slapMs).toBe(3000);
    });

    it("always sets jokerMs to 6000 regardless of input", () => {
      const result = buildRoomConfig({ preset: "basic", deckCount: 1 });
      expect(result.timers.jokerMs).toBe(6000);
    });

    it("always sets nominationMs to 20000 regardless of input", () => {
      const result = buildRoomConfig({ preset: "basic", deckCount: 1 });
      expect(result.timers.nominationMs).toBe(20000);
    });

    it("always sets swapMs to 0 (no swap deadline; wait for all lock-ins)", () => {
      const result = buildRoomConfig({ preset: "basic", deckCount: 1 });
      expect(result.timers.swapMs).toBe(0);
    });

    it("fixed timers apply even with sa preset", () => {
      const result = buildRoomConfig({ preset: "sa", deckCount: 2 });
      expect(result.timers.slapMs).toBe(3000);
      expect(result.timers.jokerMs).toBe(6000);
      expect(result.timers.nominationMs).toBe(20000);
      expect(result.timers.swapMs).toBe(0);
    });

    it("always sets stealMs to 3000", () => {
      expect(buildRoomConfig({ preset: "basic", deckCount: 1 }).timers.stealMs).toBe(3000);
      expect(buildRoomConfig({ preset: "sa", deckCount: 1 }).timers.stealMs).toBe(3000);
    });
    it("fourKindSteal: on for basic and sa", () => {
      expect(buildRoomConfig({ preset: "basic", deckCount: 1 }).cards.fourKindSteal).toBe(true);
      expect(buildRoomConfig({ preset: "sa", deckCount: 1 }).cards.fourKindSteal).toBe(true);
    });
    it("counterEight: off for basic, on for sa", () => {
      expect(buildRoomConfig({ preset: "basic", deckCount: 1 }).cards.counterEight).toBe(false);
      expect(buildRoomConfig({ preset: "sa", deckCount: 1 }).cards.counterEight).toBe(true);
    });
  });

  describe("junk keys and non-boolean values in cards ignored", () => {
    it("ignores an old card switch (jokers are set with `jokers` now)", () => {
      const result = buildRoomConfig({
        preset: "basic",
        deckCount: 1,
        cards: { joker: "yes" } as unknown as RoomConfigInput["cards"],
      });
      expect(result.jokers).toBe(0);
      expect("joker" in result.cards).toBe(false);
    });

    it("does not add unknown key 'hax' to cards", () => {
      const result = buildRoomConfig({
        preset: "basic",
        deckCount: 1,
        cards: { hax: true } as unknown as Record<string, boolean>,
      });
      expect("hax" in result.cards).toBe(false);
    });

    it("does not add unknown key 'hax' to prison", () => {
      const result = buildRoomConfig({
        preset: "basic",
        deckCount: 1,
        prison: { hax: true } as unknown as Record<string, boolean>,
      });
      expect("hax" in result.prison).toBe(false);
    });

    it("does not enable slap when prison.slap is the number 1", () => {
      const result = buildRoomConfig({
        preset: "basic",
        deckCount: 1,
        prison: { slap: 1 as unknown as boolean },
      });
      expect(result.prison.slap).toBe(false);
    });
  });

  describe("prison overrides apply", () => {
    it("enables slap when prison.slap = true", () => {
      const result = buildRoomConfig({
        preset: "basic",
        deckCount: 1,
        prison: { slap: true },
      });
      expect(result.prison.slap).toBe(true);
    });

    it("enables reverseOnDoubles when prison.reverseOnDoubles = true", () => {
      const result = buildRoomConfig({
        preset: "basic",
        deckCount: 1,
        prison: { reverseOnDoubles: true },
      });
      expect(result.prison.reverseOnDoubles).toBe(true);
    });

    it("keeps other prison toggles at their base value when only one override applied", () => {
      const result = buildRoomConfig({
        preset: "basic",
        deckCount: 1,
        prison: { slap: true },
      });
      // other prison fields should stay at basicConfig defaults
      expect(result.prison.shaming).toBe(false);
      expect(result.prison.losersTax).toBe(false);
    });
  });

  describe("cards overrides apply to the extras", () => {
    it("can switch the four-of-a-kind steal off", () => {
      const result = buildRoomConfig({ preset: "basic", deckCount: 1, cards: { fourKindSteal: false } });
      expect(result.cards.fourKindSteal).toBe(false);
    });
    it("old card switches are ignored: powers come from the preset or a custom ruleset", () => {
      const result = buildRoomConfig({ preset: "sa", deckCount: 1, cards: { joker: false } as unknown as RoomConfigInput["cards"] });
      expect(result.jokers).toBe(2);
    });
  });

  describe("custom ruleset (powers on ranks + joker count)", () => {
    it("a valid custom ruleset replaces the preset's powers and jokers", () => {
      const powers = { reset: "2", mirror: "3", under: "7", burn: "10" } as const;
      const result = buildRoomConfig({ preset: "basic", powers, jokers: 4 });
      expect(result.powers).toEqual(powers);
      expect(result.jokers).toBe(4);
    });
    it("an invalid one is reported and never applied", () => {
      expect(customRulesetProblem({ powers: { reset: "2", mirror: "2" }, jokers: 0 })).toBe("two powers on 2");
      expect(customRulesetProblem({ powers: { reset: "JOKER" }, jokers: 0 })).toBe("bad rank for reset");
      expect(customRulesetProblem({ powers: { fly: "3" }, jokers: 0 })).toBe("unknown power: fly");
      expect(customRulesetProblem({ powers: {}, jokers: 3 })).toBe("bad joker count");
      expect(customRulesetProblem({ powers: { reset: "2" } })).toBe("bad joker count");
      expect(customRulesetProblem({})).toBeNull();
      const result = buildRoomConfig({ preset: "basic", powers: { reset: "2", mirror: "2" } as never, jokers: 0 });
      expect(result.powers).toEqual({ reset: "2", mirror: "5", under: "7", burn: "10" });
    });
  });

  describe("noSafetyNet toggle", () => {
    it("noSafetyNet: off in both presets, and passes through buildRoomConfig", () => {
      expect(buildRoomConfig({ preset: "basic", deckCount: 1 }).prison.noSafetyNet).toBe(false);
      expect(buildRoomConfig({ preset: "sa", deckCount: 1 }).prison.noSafetyNet).toBe(false);
      expect(buildRoomConfig({ preset: "sa", deckCount: 1, prison: { noSafetyNet: true } }).prison.noSafetyNet).toBe(true);
    });
  });
});

describe("maxPlayers", () => {
  it("is always four", () => {
    expect(MAX_PLAYERS).toBe(4);
    expect(maxPlayers(buildRoomConfig({ preset: "basic" }))).toBe(4);
    expect(maxPlayers(southAfricanConfig(2))).toBe(4);
    expect(maxPlayers()).toBe(4);
  });
});

describe("oneDeck", () => {
  it("copies a two-deck config with deckCount 1 and every other field equal", () => {
    const two = southAfricanConfig(2);
    const one = oneDeck(two);
    expect(one.deckCount).toBe(1);
    expect(one).toEqual({ ...two, deckCount: 1 });
    expect(two.deckCount).toBe(2);
  });

  it("returns the same object when already one deck", () => {
    const x = basicConfig(1);
    expect(oneDeck(x)).toBe(x);
  });
});

describe("TOO_MANY_PLAYERS_MESSAGE", () => {
  it("is the agreed text", () => {
    expect(TOO_MANY_PLAYERS_MESSAGE).toBe("This room has more than four players. Create a new room.");
  });
});

describe("Table lock (DEV-579)", () => {
  it("is off by default, so new tables play loose on the tableau", () => {
    expect(buildRoomConfig({ preset: "basic" }).prison.tableLock).toBe(false);
    expect(tableLocked(buildRoomConfig({ preset: "sa" }))).toBe(false);
  });
  it("the Table lock checkbox reaches the engine key", () => {
    expect(PRISON_RULE_KEY["Table lock"]).toBe("tableLock");
    expect(tableLocked(buildRoomConfig({ preset: "basic", prison: { tableLock: true } }))).toBe(true);
  });
  it("the old Loose tableau title is gone and a request carrying the old key does not switch anything", () => {
    expect(PRISON_RULE_KEY["Loose tableau"]).toBeUndefined();
    const cfg = buildRoomConfig({ preset: "basic", prison: { looseTableau: false } as never });
    expect(cfg.prison.looseTableau).toBeUndefined();
    expect(tableLocked(cfg)).toBe(false);
  });
});

describe("default practice table (DEV-1003)", () => {
  it("default practice table cannot steal", () => {
    expect(buildRoomConfig(configInput(DEFAULT_GAME_CONFIG)).cards.fourKindSteal).toBe(false);
  });
});
