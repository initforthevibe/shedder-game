import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_SAVED_RULESETS, presetRuleset } from "../customRuleset";
import {
  MAX_PUBLISHED_RULESETS,
  applyVote,
  authorLabel,
  OFFICIAL_AUTHOR,
  checkPublish,
  copyToAccount,
  isPublished,
  parseSort,
  publishedNameProblem,
  sortListing,
  voteProblem,
} from "../marketplace";
import { publicRulesetOf } from "../publishedRulesets";

const std = presetRuleset("standard");
const adv = presetRuleset("advanced");

describe("publishedNameProblem", () => {
  it("accepts ordinary and mild names", () => {
    expect(publishedNameProblem("Shithead classic")).toBeNull();
    expect(publishedNameProblem("Nacht van de 7")).toBeNull();
    expect(publishedNameProblem("Raccoon royale")).toBeNull();
  });
  it("applies the saved-name rules", () => {
    expect(publishedNameProblem("")).not.toBeNull();
    expect(publishedNameProblem("x".repeat(41))).not.toBeNull();
    expect(publishedNameProblem(5)).not.toBeNull();
  });
  it("refuses links and addresses", () => {
    expect(publishedNameProblem("see http://x.nl")).not.toBeNull();
    expect(publishedNameProblem("www.cards.nl")).not.toBeNull();
    expect(publishedNameProblem("me@x")).not.toBeNull();
  });
  it("refuses slurs even with swaps and separators", () => {
    expect(publishedNameProblem("F4gg0t rules")).not.toBeNull();
    expect(publishedNameProblem("n i g g e r")).not.toBeNull();
    expect(publishedNameProblem("RETARD")).not.toBeNull();
  });
});

describe("checkPublish", () => {
  it("publishes a valid saved ruleset under its clean name", () => {
    expect(checkPublish({ name: "  My   rules ", ruleset: std }, [])).toEqual({ ok: true, name: "My rules", ruleset: std });
  });
  it("refuses a bad name with 422", () => {
    expect(checkPublish({ name: "www.x.nl", ruleset: std }, [])).toMatchObject({ ok: false, status: 422 });
  });
  it("refuses a broken table with 422", () => {
    expect(checkPublish({ name: "ok", ruleset: { powers: {} } }, [])).toMatchObject({ ok: false, status: 422 });
  });
  it("refuses a duplicate table and a full shelf with 409", () => {
    expect(checkPublish({ name: "ok", ruleset: std }, [{ ruleset: std }])).toMatchObject({ ok: false, status: 409 });
    const full = Array.from({ length: MAX_PUBLISHED_RULESETS }, () => ({ ruleset: adv }));
    expect(checkPublish({ name: "ok", ruleset: std }, full)).toMatchObject({ ok: false, status: 409 });
  });
  it("isPublished matches by table, not name", () => {
    expect(isPublished(std, [{ ruleset: std }])).toBe(true);
    expect(isPublished(adv, [{ ruleset: std }])).toBe(false);
  });
});

describe("voteProblem", () => {
  it("refuses own and hidden, allows others", () => {
    expect(voteProblem({ authorId: "a", hidden: false }, "a")).toBe("own");
    expect(voteProblem({ authorId: "a", hidden: true }, "b")).toBe("hidden");
    expect(voteProblem({ authorId: "a", hidden: false }, "b")).toBeNull();
    expect(voteProblem({ authorId: null, hidden: false }, "b")).toBeNull();
  });
});

describe("applyVote", () => {
  it("is idempotent and never negative", () => {
    const up = applyVote({ votes: 2, voted: false }, true);
    expect(up).toEqual({ votes: 3, voted: true });
    expect(applyVote(up, true)).toBe(up);
    expect(applyVote(up, false)).toEqual({ votes: 2, voted: false });
    expect(applyVote({ votes: 0, voted: true }, false).votes).toBe(0);
  });
});

describe("sortListing", () => {
  const items = [
    { id: "a", votes: 1, createdAt: "2026-11-01T00:00:00Z" },
    { id: "b", votes: 5, createdAt: "2026-10-01T00:00:00Z" },
    { id: "c", votes: 5, createdAt: "2026-11-10T00:00:00Z" },
    { id: "d", votes: 0, createdAt: "2026-11-17T00:00:00Z" },
  ];
  it("popular: votes, then newest", () => {
    expect(sortListing(items, "popular").map((i) => i.id)).toEqual(["c", "b", "a", "d"]);
  });
  it("new: newest first", () => {
    expect(sortListing(items, "new").map((i) => i.id)).toEqual(["d", "c", "a", "b"]);
  });
  it("does not mutate and breaks full ties by id", () => {
    const t = [
      { id: "z", votes: 1, createdAt: "2026-11-01T00:00:00Z" },
      { id: "y", votes: 1, createdAt: "2026-11-01T00:00:00Z" },
    ];
    expect(sortListing(t, "popular").map((i) => i.id)).toEqual(["y", "z"]);
    expect(t[0].id).toBe("z");
  });
  it("puts official rulesets first under both sorts (DEV-1003)", () => {
    const withOfficial = [...items, { id: "o", votes: 0, createdAt: "2026-01-01T00:00:00Z", official: true }];
    expect(sortListing(withOfficial, "popular").map((i) => i.id)).toEqual(["o", "c", "b", "a", "d"]);
    expect(sortListing(withOfficial, "new").map((i) => i.id)).toEqual(["o", "d", "c", "a", "b"]);
  });
  it("puts featured after official and before the rest under both sorts (DEV-1282)", () => {
    const list = [
      ...items,
      { id: "o", votes: 0, createdAt: "2026-01-01T00:00:00Z", official: true },
      { id: "f", votes: 2, createdAt: "2026-01-02T00:00:00Z", featured: true },
    ];
    expect(sortListing(list, "popular").map((i) => i.id)).toEqual(["o", "f", "c", "b", "a", "d"]);
    expect(sortListing(list, "new").map((i) => i.id)).toEqual(["o", "f", "d", "c", "a", "b"]);
  });
  it("the database query orders featured after official, before votes and age (DEV-1282)", () => {
    const src = readFileSync(path.resolve(__dirname, "../publishedRulesets.ts"), "utf8");
    const list = src.slice(src.indexOf("export async function listPublishedRulesets"));
    const featured = list.indexOf('.order("featured_at", { ascending: false, nullsFirst: false })');
    expect(featured).toBeGreaterThan(list.indexOf('.order("official"'));
    expect(featured).toBeLessThan(list.indexOf('.order("vote_count"'));
    expect(featured).toBeLessThan(list.indexOf('.order("created_at"'));
  });
  it("the database query orders official rows first, before votes and age (DEV-1003)", () => {
    const src = readFileSync(path.resolve(__dirname, "../publishedRulesets.ts"), "utf8");
    const list = src.slice(src.indexOf("export async function listPublishedRulesets"));
    const official = list.indexOf('.order("official", { ascending: false })');
    expect(official).toBeGreaterThan(-1);
    expect(official).toBeLessThan(list.indexOf('.order("vote_count"'));
    expect(official).toBeLessThan(list.indexOf('.order("created_at"'));
  });
  it("parseSort defaults to popular", () => {
    expect(parseSort("new")).toBe("new");
    expect(parseSort("x")).toBe("popular");
    expect(parseSort(null)).toBe("popular");
  });
});

describe("copyToAccount", () => {
  it("copies name and stored table", () => {
    expect(copyToAccount({ name: "Cool", ruleset: { ...std, extra: 1 } }, 0)).toEqual({ ok: true, name: "Cool", ruleset: std });
  });
  it("respects the saved cap", () => {
    expect(copyToAccount({ name: "Cool", ruleset: std }, MAX_SAVED_RULESETS)).toMatchObject({ ok: false, status: 409 });
    expect(copyToAccount({ name: "Cool", ruleset: std }, MAX_SAVED_RULESETS - 1).ok).toBe(true);
  });
  it("refuses a broken stored table", () => {
    expect(copyToAccount({ name: "Cool", ruleset: "x" }, 0)).toMatchObject({ ok: false, status: 422 });
  });
});

describe("authorLabel", () => {
  it("falls back to Removed player", () => {
    expect(authorLabel(null)).toBe("Removed player");
    expect(authorLabel("  ")).toBe("Removed player");
    expect(authorLabel("Pascal")).toBe("Pascal");
  });

  it("names shithead.eu for an official ruleset", () => {
    expect(authorLabel(null, true)).toBe("shithead.eu");
    expect(authorLabel(null, true)).toBe(OFFICIAL_AUTHOR);
    expect(authorLabel(null, false)).toBe("Removed player");
  });
});

describe("publicRulesetOf (DEV-1282)", () => {
  const row = (over: Partial<Record<string, unknown>> = {}) => ({
    id: "3f2b8a52-1c34-4d6e-9a71-0e5f6d7c8b9a",
    author_id: "a1",
    name: "Cousin rules",
    ruleset: std,
    vote_count: 4,
    hidden: false,
    official: false,
    featured_at: null,
    created_at: "2026-12-01T10:00:00Z",
    ...over,
  });

  it("maps a visible row", () => {
    expect(publicRulesetOf(row(), "Pascal")).toEqual({
      id: "3f2b8a52-1c34-4d6e-9a71-0e5f6d7c8b9a",
      name: "Cousin rules",
      ruleset: std,
      author: "Pascal",
      votes: 4,
      official: false,
      featured: false,
    });
  });
  it("hides a hidden row", () => {
    expect(publicRulesetOf(row({ hidden: true }), "Pascal")).toBeNull();
  });
  it("drops a ruleset that fails validation", () => {
    expect(publicRulesetOf(row({ ruleset: { powers: "nope" } }), "Pascal")).toBeNull();
  });
  it("an old row has no house rules", () => {
    expect(publicRulesetOf(row(), null)?.ruleset.house).toBeUndefined();
  });
  it("marks a featured row", () => {
    expect(publicRulesetOf(row({ featured_at: "2026-12-02T00:00:00Z" }), "P")?.featured).toBe(true);
  });
  it("official rows carry no author", () => {
    expect(publicRulesetOf(row({ official: true, author_id: null }), null)?.author).toBeNull();
  });
});
