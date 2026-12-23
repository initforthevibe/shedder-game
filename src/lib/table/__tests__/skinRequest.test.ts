import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TABLE_SKIN_IDS } from "../skins";
import { decideSkinPut, effectiveStored } from "../skinRequest";

describe("table skin PUT", () => {
  it("refuses a locked skin, an unknown one and a bad body", () => {
    expect(decideSkinPut({ skin: "throne" }, {})).toEqual({ status: 403 });
    expect(decideSkinPut({ skin: "bogus" }, {})).toEqual({ status: 422 });
    expect(decideSkinPut(null, {})).toEqual({ status: 400 });
    expect(decideSkinPut({ skin: 3 }, {})).toEqual({ status: 400 });
    expect(decideSkinPut([], {})).toEqual({ status: 400 });
  });

  it("accepts the felt always and a boss skin once its boss is beaten", () => {
    expect(decideSkinPut({ skin: "felt" }, {})).toEqual({ status: 200, skin: "felt" });
    expect(decideSkinPut({ skin: "throne" }, { 11: 1 })).toEqual({ status: 200, skin: "throne" });
  });
});

describe("the effective stored skin", () => {
  it("falls back to the felt when the pick is missing, unknown or no longer owned", () => {
    expect(effectiveStored(null, {})).toBe("felt");
    expect(effectiveStored("bogus", { 11: 3 })).toBe("felt");
    expect(effectiveStored("throne", {})).toBe("felt");
    expect(effectiveStored("throne", { 11: 2 })).toBe("throne");
  });
});

describe("migration 0043", () => {
  const sql = readFileSync(join(__dirname, "../../../../supabase/migrations/0043_table_skins.sql"), "utf8");
  it("allows exactly the boss skins", () => {
    const list = /check \(skin in \(([^)]*)\)\)/.exec(sql)?.[1] ?? "";
    const ids = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(ids).toEqual(TABLE_SKIN_IDS.filter((id) => id !== "felt"));
  });
  it("is server-only", () => {
    expect(sql).toMatch(/enable row level security/);
    expect(sql).toMatch(/revoke all on table public\.table_skins from anon, authenticated/);
    expect(sql).not.toMatch(/create policy/i);
  });
});
