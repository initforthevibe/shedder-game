import { describe, expect, it } from "vitest";
import { STEALING_RULE } from "../rules";
import { ADVANCED_SUMMARY, FAQS, HOUSE_RULES, INTRO, STANDARD_SUMMARY, powerRows } from "../variants";

describe("variants page content", () => {
  it("reads the Standard and Advanced presets from the engine", () => {
    const byPower = Object.fromEntries(powerRows().map((r) => [r.power, r]));
    expect(byPower.reset).toMatchObject({ standard: "2", advanced: "2" });
    expect(byPower.mirror).toMatchObject({ standard: "5", advanced: "5" });
    expect(byPower.under).toMatchObject({ standard: "7", advanced: "7" });
    expect(byPower.burn).toMatchObject({ standard: "10", advanced: "10" });
    expect(byPower.skip).toMatchObject({ standard: null, advanced: "8" });
    expect(byPower.reverse).toMatchObject({ standard: null, advanced: "Q" });
    expect(byPower.nominate).toMatchObject({ standard: null, advanced: "A" });
  });

  it("matches the preset switches", () => {
    expect(STANDARD_SUMMARY).toEqual({ jokers: 0 });
    expect(ADVANCED_SUMMARY).toEqual({ jokers: 2 });
  });

  it("lists Stealing first among the house rules, from the single source", () => {
    expect(HOUSE_RULES[0]).toEqual(STEALING_RULE);
    expect(HOUSE_RULES.map((r) => r.title)).toContain(STEALING_RULE.title);
  });

  it("describes Standard plus Custom special cards and Advanced as a marketplace ruleset", () => {
    expect(INTRO).not.toMatch(/Advanced or custom/);
    const faqs = FAQS.map((f) => f.a).join(" ");
    expect(faqs).toMatch(/marketplace/);
  });

  it("has answers for every question", () => {
    for (const f of FAQS) expect(f.a.length).toBeGreaterThan(20);
  });
});
