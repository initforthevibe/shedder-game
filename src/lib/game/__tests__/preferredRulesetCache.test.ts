import { describe, expect, it } from "vitest";
import { presetRuleset } from "../customRuleset";
import { parseCachedPreferred } from "../preferredRulesetCache";

const ME = "11111111-1111-4111-8111-111111111111";
const YOU = "22222222-2222-4222-8222-222222222222";
const RID = "33333333-3333-4333-8333-333333333333";

describe("preferred ruleset device cache (DEV-1164)", () => {
  const raw = JSON.stringify({ owner: ME, id: RID, name: "Advanced", ruleset: presetRuleset("advanced") });
  it("reads its own account's entry", () => {
    expect(parseCachedPreferred(raw, ME)).toMatchObject({ id: RID, name: "Advanced", preferred: true });
  });
  it("never shows another account's ruleset on a shared device", () => {
    expect(parseCachedPreferred(raw, YOU)).toBeNull();
  });
  it("ignores missing, broken or malformed entries", () => {
    expect(parseCachedPreferred(null, ME)).toBeNull();
    expect(parseCachedPreferred("{not json", ME)).toBeNull();
    expect(parseCachedPreferred(JSON.stringify({ owner: ME, id: "x", name: "A", ruleset: presetRuleset("standard") }), ME)).toBeNull();
    expect(parseCachedPreferred(JSON.stringify({ owner: ME, id: RID, name: "", ruleset: presetRuleset("standard") }), ME)).toBeNull();
    expect(parseCachedPreferred(JSON.stringify({ owner: ME, id: RID, name: "A", ruleset: { powers: {} } }), ME)).toBeNull();
  });
});
