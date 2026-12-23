import { describe, expect, test } from "vitest";
import { AVATARS, LOCKED_AVATAR_KEYS, avatarRarity, type AvatarKey } from "@/lib/avatars";
import type { JourneyProgress } from "../progress";
import { UNLOCK_HINT, unlockedCharacters } from "../unlocks";

const upTo = (level: number, star: 1 | 2 | 3 = 1): JourneyProgress =>
  Object.fromEntries(Array.from({ length: level }, (_, i) => [i + 1, star]));
const own = (journey: JourneyProgress, kinds: ("monthWin" | "shitheadOfMonth")[] = []) =>
  unlockedCharacters({ journey, monthAwards: kinds.map((kind) => ({ kind })) });

const STARTERS: AvatarKey[] = AVATARS.filter((a) => !(LOCKED_AVATAR_KEYS as readonly string[]).includes(a.key)).map((a) => a.key);
const locked = (owned: Set<AvatarKey>) => LOCKED_AVATAR_KEYS.filter((k) => owned.has(k));

describe("unlockedCharacters", () => {
  test("a new player owns the thirteen starters and nothing locked", () => {
    const o = own({});
    expect([...o].sort()).toEqual([...STARTERS].sort());
    expect(STARTERS).toHaveLength(13);
    expect(o.has("r2p2")).toBe(true);
    expect(locked(o)).toEqual([]);
  });

  test("the Champ comes from Winner of the month only, Sir Plunger from Shithead of the month only", () => {
    expect(locked(own({}, ["monthWin"]))).toEqual(["champ"]);
    expect(locked(own({}, ["shitheadOfMonth"]))).toEqual(["plunger"]);
    expect(locked(own({}, ["monthWin", "shitheadOfMonth", "monthWin"]))).toEqual(["champ", "plunger"]);
  });

  test("Card Shark, The Reaper and Lord Shithead come with levels 8, 9 and 11, at any star", () => {
    expect(locked(own(upTo(7)))).toEqual([]);
    expect(locked(own(upTo(8)))).toEqual(["cardshark"]);
    expect(locked(own(upTo(9)))).toEqual(["cardshark", "reaper"]);
    expect(locked(own(upTo(10)))).toEqual(["cardshark", "reaper"]);
    expect(locked(own(upTo(11)))).toEqual(["cardshark", "reaper", "lordshithead"]);
    expect(locked(own(upTo(11, 3)))).toContain("goose");
  });

  test("the Golden Goose needs 3 stars on all eleven levels, nothing less", () => {
    expect(own(upTo(11, 2)).has("goose")).toBe(false);
    expect(own({ ...upTo(11, 3), 7: 2 }).has("goose")).toBe(false);
    expect(own(upTo(10, 3)).has("goose")).toBe(false);
    expect(own(upTo(11, 3)).has("goose")).toBe(true);
  });

  test("journey progress never gives a monthly character, and a title never gives a journey one", () => {
    expect(own(upTo(11, 3)).has("champ")).toBe(false);
    expect(own(upTo(11, 3)).has("plunger")).toBe(false);
    const titles = own({}, ["monthWin", "shitheadOfMonth"]);
    for (const k of ["cardshark", "reaper", "lordshithead", "goose"] as const) expect(titles.has(k)).toBe(false);
  });

  test("everything unlocked: every character", () => {
    expect(own(upTo(11, 3), ["monthWin", "shitheadOfMonth"]).size).toBe(AVATARS.length);
  });

  test("a locked character is never owned without its unlock (every one, alone)", () => {
    for (const key of LOCKED_AVATAR_KEYS) expect(own({}).has(key)).toBe(false);
  });
});

describe("avatarRarity and the unlock hints", () => {
  test("every character has a rarity and every locked one a hint", () => {
    expect(Object.fromEntries(AVATARS.map((a) => [a.key, avatarRarity(a.key)]))).toEqual({
      gorilla: "starter", sailor: "starter", oldman: "starter", marnie: "starter", chicken: "starter", dove: "starter",
      neckbeard: "starter", granny: "starter", disco: "starter", punk: "starter", frog: "starter", tweaker: "starter",
      r2p2: "starter",
      champ: "monthly", plunger: "monthly",
      cardshark: "legendary", reaper: "legendary", lordshithead: "legendary",
      goose: "mythic",
    });
    for (const k of LOCKED_AVATAR_KEYS) expect(UNLOCK_HINT[k].length).toBeGreaterThan(5);
    expect(UNLOCK_HINT.cardshark).toBe("Beat level 8 of the Journey");
    expect(UNLOCK_HINT.champ).toBe("Win a month");
  });
});
