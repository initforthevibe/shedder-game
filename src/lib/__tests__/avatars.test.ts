import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AVATARS,
  CLASSIC_AVATARS,
  JOURNEY_ONLY_AVATARS,
  LOCKED_AVATAR_KEYS,
  MASCOT_KEY,
  STARTER_AVATARS,
  avatarRarity,
  isLockedAvatarKey,
  isRenderableAvatarKey,
  avatarUrl,
  characterName,
  displayAvatar,
  distinctAvatarKeys,
  isAvatarKey,
  lastShithead,
  mascotHolder,
  randomAvatarKey,
  withMascot,
} from "../avatars";

const DIR = path.resolve(__dirname, "../../../public/avatars");

describe("avatar manifest", () => {
  it("lists the twelve originals, then R2-P2 and the six unlockables, in order", () => {
    expect(AVATARS.map((a) => a.key)).toEqual([
      "gorilla", "sailor", "oldman", "marnie", "chicken", "dove",
      "neckbeard", "granny", "disco", "punk", "frog", "tweaker",
      "r2p2", "champ", "plunger", "cardshark", "reaper", "lordshithead", "goose",
    ]);
    expect(CLASSIC_AVATARS).toHaveLength(12);
    expect(STARTER_AVATARS.map((a) => a.key)).toEqual([...CLASSIC_AVATARS.map((a) => a.key), "r2p2"]);
  });
  it("gives every character its fixed name (owner's choice 2026-11-15)", () => {
    expect(Object.fromEntries(AVATARS.map((a) => [a.key, a.name]))).toEqual({
      gorilla: "Harambe",
      sailor: "Barnacle Bill",
      oldman: "Old fart",
      marnie: "Marnie",
      chicken: "Gobble Gobble",
      dove: "Real Bird",
      neckbeard: "Captain Neckbeard",
      granny: "Old Hippie",
      disco: "Glitter",
      punk: "Punk",
      frog: "Ribbit",
      tweaker: "Tweaker",
      r2p2: "R2-P2",
      champ: "The Champ",
      plunger: "Sir Plunger",
      cardshark: "Card Shark",
      reaper: "The Reaper",
      lordshithead: "Lord Shithead",
      goose: "The Golden Goose",
    });
    expect(new Set(AVATARS.map((a) => a.name)).size).toBe(AVATARS.length);
    expect(characterName("frog")).toBe("Ribbit");
    expect(characterName("shithead")).toBeNull();
  });
  it("matches the files in public/avatars exactly", () => {
    const listed = AVATARS.map((a) => `${a.key}.webp`).sort();
    for (const f of listed) expect(existsSync(path.join(DIR, f))).toBe(true);
    // the journey-only pictures are the only other files
    const extra = JOURNEY_ONLY_AVATARS.map((k) => `${k}.webp`);
    for (const f of extra) expect(existsSync(path.join(DIR, f))).toBe(true);
    expect(readdirSync(DIR).filter((f) => f.endsWith(".webp")).sort()).toEqual([...listed, ...extra].sort());
  });
});

describe("isAvatarKey", () => {
  it("accepts pickable keys only", () => {
    expect(isAvatarKey("frog")).toBe(true);
    expect(isAvatarKey(MASCOT_KEY)).toBe(false);
    expect(isAvatarKey("♠")).toBe(false);
    expect(isAvatarKey("../x")).toBe(false);
    expect(isAvatarKey("constructor")).toBe(false);
    expect(isAvatarKey(undefined)).toBe(false);
    expect(isAvatarKey(3)).toBe(false);
  });
});

describe("avatarUrl", () => {
  it("maps keys to images and everything else to null", () => {
    expect(avatarUrl("marnie")).toBe("/avatars/marnie.webp");
    expect(avatarUrl("shithead")).toBe("/mascot/one-curl.webp");
    expect(avatarUrl("♠")).toBeNull();
    expect(avatarUrl("")).toBeNull();
  });
});

describe("randomAvatarKey", () => {
  it("covers the range and never returns the mascot", () => {
    expect(randomAvatarKey(() => 0)).toBe("gorilla");
    expect(randomAvatarKey(() => 0.9999)).toBe("tweaker");
    // new accounts are dealt one of the original twelve (random_avatar_key() in SQL), never a locked one
    for (let i = 0; i < 200; i++) {
      const k = randomAvatarKey();
      expect(isAvatarKey(k)).toBe(true);
      expect(isLockedAvatarKey(k)).toBe(false);
      expect(CLASSIC_AVATARS.map((a) => a.key)).toContain(k);
    }
  });
});

describe("distinctAvatarKeys", () => {
  const all = AVATARS.map((a) => a.key);
  // Deterministic LCG so tests do not depend on Math.random.
  const seeded = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;

  it("returns count distinct pickable keys, never the mascot", () => {
    for (let n = 0; n <= 12; n++) {
      const keys = distinctAvatarKeys(n, seeded(n + 1));
      expect(keys).toHaveLength(n);
      expect(new Set(keys).size).toBe(n);
      for (const k of keys) {
        expect(isAvatarKey(k)).toBe(true);
        expect(k).not.toBe(MASCOT_KEY);
      }
    }
    // Real randomness path too.
    const real = distinctAvatarKeys(4);
    expect(new Set(real).size).toBe(4);
  });
  it("is deterministic for an injected rand", () => {
    expect(distinctAvatarKeys(4, seeded(7))).toEqual(distinctAvatarKeys(4, seeded(7)));
  });
  it("draws from the original twelve only: all twelve for 12, clamped above", () => {
    const classic = CLASSIC_AVATARS.map((a) => a.key);
    expect([...distinctAvatarKeys(12, seeded(3))].sort()).toEqual([...classic].sort());
    expect([...distinctAvatarKeys(13, seeded(3))].sort()).toEqual([...classic].sort());
    expect(all.length).toBe(19);
  });
});

function migration(file: string): string {
  return readFileSync(path.resolve(__dirname, "../../../supabase/migrations", file), "utf8");
}

/** Every parenthesised or bracketed list made of quoted strings only, comments left out. */
function listsOf(sql: string): string[][] {
  const body = sql
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n");
  return [...body.matchAll(/[(\[]\s*('[^']*'(?:\s*,\s*'[^']*')*)\s*[)\]]/g)].map((m) =>
    [...m[1].matchAll(/'([^']*)'/g)].map((x) => x[1]),
  );
}

describe("migration 0008 key lists (the original twelve)", () => {
  const lists = listsOf(migration("0008_avatar_keys.sql"));
  const keys = CLASSIC_AVATARS.map((a) => a.key);

  it("finds the function array, the backfill list and the check constraint", () => {
    expect(lists).toHaveLength(3);
  });
  it("each list equals the original twelve and excludes the mascot", () => {
    for (const list of lists) {
      expect([...list].sort()).toEqual([...keys].sort());
      expect(list).not.toContain(MASCOT_KEY);
    }
  });
});

describe("migration 0034 key lists (DEV-595)", () => {
  const sql = migration("0034_avatar_keys_unlockables.sql");
  const lists = listsOf(sql);
  const check = lists.find((l) => l.includes("gorilla")) ?? [];
  const locked = lists.find((l) => l.includes("champ") && !l.includes("gorilla")) ?? [];

  it("has the widened check constraint, the role test and the locked list, nothing else", () => {
    expect(lists).toHaveLength(3);
    expect(lists.some((l) => l.join() === "anon,authenticated")).toBe(true);
  });
  it("the check constraint equals AVATARS: no mascot, no journey-only picture", () => {
    expect([...check].sort()).toEqual(AVATARS.map((a) => a.key as string).sort());
    expect(check).not.toContain(MASCOT_KEY);
    for (const k of JOURNEY_ONLY_AVATARS) expect(check).not.toContain(k);
  });
  it("the guard's locked list equals LOCKED_AVATAR_KEYS, and R2-P2 is not locked", () => {
    expect([...locked].sort()).toEqual([...LOCKED_AVATAR_KEYS].sort());
    expect(locked).not.toContain("r2p2");
    for (const k of locked) expect(isAvatarKey(k)).toBe(true);
  });
  it("guards browser roles on insert and on a changed key, and leaves random_avatar_key alone", () => {
    expect(sql).toMatch(/auth\.role\(\)\) in \('anon', 'authenticated'\)/);
    expect(sql).toMatch(/tg_op = 'INSERT' or new\.avatar is distinct from old\.avatar/);
    expect(sql).toMatch(/before insert or update of avatar on public\.profiles/);
    expect(sql).not.toMatch(/function public\.random_avatar_key/);
    expect(sql).not.toMatch(/add column/i);
    expect(sql).toMatch(/drop trigger if exists profiles_guard_locked_avatar/);
  });
});

describe("locked keys, rarity and renderable keys (DEV-595)", () => {
  it("lists the six locked keys, all pickable", () => {
    expect([...LOCKED_AVATAR_KEYS]).toEqual(["champ", "plunger", "cardshark", "reaper", "lordshithead", "goose"]);
    for (const k of LOCKED_AVATAR_KEYS) expect(isAvatarKey(k)).toBe(true);
    expect(isLockedAvatarKey("frog")).toBe(false);
    expect(isLockedAvatarKey("r2p2")).toBe(false);
    expect(isLockedAvatarKey("constructor")).toBe(false);
    expect(isLockedAvatarKey(undefined)).toBe(false);
  });
  it("rates every key: monthly, legendary, mythic, everything else a starter", () => {
    expect(avatarRarity("champ")).toBe("monthly");
    expect(avatarRarity("plunger")).toBe("monthly");
    expect(["cardshark", "reaper", "lordshithead"].map(avatarRarity)).toEqual(["legendary", "legendary", "legendary"]);
    expect(avatarRarity("goose")).toBe("mythic");
    for (const a of STARTER_AVATARS) expect(avatarRarity(a.key)).toBe("starter");
    for (const bad of [null, undefined, "", "constructor", "__proto__", "toString", MASCOT_KEY, "dancer1", "upload:x/y", "♠"]) {
      expect(avatarRarity(bad)).toBe("starter");
    }
  });
  it("renders journey-only pictures but never lets them be picked or stored", () => {
    for (const k of JOURNEY_ONLY_AVATARS) {
      expect(isRenderableAvatarKey(k)).toBe(true);
      expect(isAvatarKey(k)).toBe(false);
      expect(avatarUrl(k)).toBe(`/avatars/${k}.webp`);
    }
    expect(avatarUrl("goose")).toBe("/avatars/goose.webp");
  });
  it("hostile strings and legacy symbols never become image URLs", () => {
    for (const bad of ["../etc/passwd", "dancer1/../x", "goose.webp", "constructor", "__proto__", "a b", "DANCER1", "https://evil.example/x", "♠", ""]) {
      expect(isRenderableAvatarKey(bad)).toBe(false);
      expect(avatarUrl(bad)).toBeNull();
    }
  });
});

describe("mascotHolder", () => {
  it("keeps the previous holder while a game is being played", () => {
    expect(mascotHolder({ phase: "playing", finishedOrder: null, previousHolderId: "a" })).toBe("a");
    expect(mascotHolder({ phase: "playing", finishedOrder: undefined, previousHolderId: undefined })).toBeNull();
    expect(mascotHolder({ phase: "playing", finishedOrder: ["w", "x", "l"], previousHolderId: null })).toBeNull();
  });
  it("hands the mascot to the last finisher once the game is finished", () => {
    expect(mascotHolder({ phase: "finished", finishedOrder: ["w", "x", "l"], previousHolderId: "a" })).toBe("l");
  });
  it("keeps the previous holder when a finished order has a malformed entry", () => {
    expect(mascotHolder({ phase: "finished", finishedOrder: ["w", ""], previousHolderId: "a" })).toBe("a");
  });
  it("falls back to the previous holder when the order is unusable", () => {
    expect(mascotHolder({ phase: "finished", finishedOrder: ["solo"], previousHolderId: "a" })).toBe("a");
    expect(mascotHolder({ phase: "finished", finishedOrder: [], previousHolderId: "a" })).toBe("a");
    expect(mascotHolder({ phase: "finished", finishedOrder: null, previousHolderId: "a" })).toBe("a");
  });
});

describe("lastShithead", () => {
  it("returns the last id of a valid order", () => {
    expect(lastShithead(["w", "l"])).toBe("l");
  });
  it("returns null for anything untrustworthy", () => {
    for (const bad of [["solo"], [], null, "abc", [1, 2], ["w", ""]]) {
      expect(lastShithead(bad)).toBeNull();
    }
  });
  it("rejects an empty last id and a non-string entry mid-order", () => {
    expect(lastShithead(["", "l"])).toBeNull();
    expect(lastShithead(["w", 3, "l"])).toBeNull();
  });
});

describe("withMascot", () => {
  const players = [
    { profile_id: "a", avatar: "frog", name: "Ann" },
    { profile_id: "b", avatar: "punk", name: "Bob" },
  ];
  it("swaps only the holder's avatar and keeps other entries identical", () => {
    const snapshot = structuredClone(players);
    const out = withMascot(players, "b");
    expect(out).not.toBe(players);
    expect(out[0]).toBe(players[0]);
    expect(out[1]).toEqual({ profile_id: "b", avatar: MASCOT_KEY, name: "Bob" });
    expect(players).toEqual(snapshot);
  });
  it("changes nothing without a holder or when the holder is not listed", () => {
    for (const holder of [null, undefined, "zzz"]) {
      const out = withMascot(players, holder);
      expect(out).not.toBe(players);
      expect(out).toHaveLength(2);
      expect(out[0]).toBe(players[0]);
      expect(out[1]).toBe(players[1]);
    }
  });
});

describe("withMascot with nullable avatars", () => {
  const players = [
    { profile_id: "a", avatar: null, display_name: null },
    { profile_id: "b", avatar: "punk", display_name: "Bob" },
    { profile_id: "c" },
  ];
  it("gives a holder with a null avatar the mascot", () => {
    const out = withMascot(players, "a");
    expect(out[0]).toEqual({ profile_id: "a", avatar: MASCOT_KEY, display_name: null });
    expect(out[1]).toBe(players[1]);
  });
  it("leaves a non-holder's null or missing avatar alone", () => {
    const out = withMascot(players, "b");
    expect(out[0]).toBe(players[0]);
    expect(out[0].avatar).toBeNull();
    expect(out[2]).toBe(players[2]);
    expect(out[2].avatar).toBeUndefined();
  });
  it("gives a holder with no avatar field the mascot", () => {
    expect(withMascot(players, "c")[2]).toEqual({ profile_id: "c", avatar: MASCOT_KEY });
  });
});

describe("displayAvatar", () => {
  it("shows the mascot for the holder", () => {
    expect(displayAvatar("a", "frog", "a")).toBe(MASCOT_KEY);
  });
  it("shows the own avatar otherwise", () => {
    expect(displayAvatar("a", "frog", "b")).toBe("frog");
    expect(displayAvatar(null, "frog", "a")).toBe("frog");
    expect(displayAvatar("a", "frog", null)).toBe("frog");
    expect(displayAvatar("", "frog", "")).toBe("frog");
  });
  it("passes a null or undefined avatar through as null", () => {
    expect(displayAvatar("a", null, "b")).toBeNull();
    expect(displayAvatar("a", undefined, "b")).toBeNull();
    expect(displayAvatar(null, undefined, null)).toBeNull();
  });
  it("shows the mascot for the holder even without an own avatar", () => {
    expect(displayAvatar("a", null, "a")).toBe(MASCOT_KEY);
    expect(displayAvatar("a", undefined, "a")).toBe(MASCOT_KEY);
  });
});
