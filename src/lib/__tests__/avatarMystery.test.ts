import { describe, expect, test } from "vitest";
import { AVATARS, avatarRarity } from "@/lib/avatars";
import { MYSTERY_ALT, MYSTERY_NAME, PREMIUM_AVATAR_KEYS, isPremiumAvatar, mysteryTreatment } from "@/lib/avatarMystery";
import { PRIZES } from "@/components/home/JourneySection";
import { opponentLook, speakerLabel } from "@/lib/journey/mystery";
import { LEVELS, levelById } from "@/lib/journey/levels";
import { unlockedFromJourney } from "@/lib/journey/unlocks";
import type { JourneyProgress } from "@/lib/journey/progress";

const ALL_BEATEN: JourneyProgress = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [i + 1, 3])) as JourneyProgress;
const upTo = (n: number): JourneyProgress => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 1])) as JourneyProgress;

describe("premium characters", () => {
  test("are exactly the legendary and mythic ones, never the monthly characters", () => {
    const rare = AVATARS.filter((a) => ["legendary", "mythic"].includes(avatarRarity(a.key))).map((a) => a.key);
    expect([...PREMIUM_AVATAR_KEYS].sort()).toEqual(rare.sort());
    expect(isPremiumAvatar("champ")).toBe(false);
    expect(isPremiumAvatar("plunger")).toBe(false);
    expect(isPremiumAvatar("frog")).toBe(false);
  });

  test("isPremiumAvatar rejects non-keys and prototype names", () => {
    for (const bad of [null, undefined, 3, "", "constructor", "__proto__", "toString", "upload:x"]) expect(isPremiumAvatar(bad)).toBe(false);
  });

  test("the homepage prize row shows exactly the premium characters", () => {
    expect(PRIZES.map((p) => p.key).sort()).toEqual([...PREMIUM_AVATAR_KEYS].sort());
  });
});

describe("mysteryTreatment", () => {
  test("a premium character the viewer has not unlocked is a mystery: no name, neutral alt, no ring", () => {
    for (const key of PREMIUM_AVATAR_KEYS) {
      const t = mysteryTreatment(key, "Real Name", new Set());
      expect(t).toEqual({ mystery: true, name: MYSTERY_NAME, alt: MYSTERY_ALT, rarity: "starter" });
      expect(mysteryTreatment(key, "Real Name", undefined).mystery).toBe(true);
    }
    expect(MYSTERY_ALT).not.toMatch(/shark|reaper|lord|goose/i);
  });

  test("once unlocked it is sharp, named and wears its ring again", () => {
    const t = mysteryTreatment("cardshark", "Card Shark", new Set(["cardshark"]));
    expect(t).toEqual({ mystery: false, name: "Card Shark", alt: "", rarity: "legendary" });
    expect(mysteryTreatment("goose", "The Golden Goose", new Set(["goose"])).rarity).toBe("mythic");
  });

  test("unlocking one premium character does not reveal another", () => {
    const owned = new Set(["reaper"]);
    expect(mysteryTreatment("reaper", "The Reaper", owned).mystery).toBe(false);
    expect(mysteryTreatment("lordshithead", "Lord Shithead", owned).mystery).toBe(true);
  });

  test("starters and monthly characters are never a mystery, owned or not", () => {
    for (const key of ["frog", "r2p2", "champ", "plunger", "dancer1", "cosmo", "shithead"]) {
      expect(mysteryTreatment(key, "X", new Set()).mystery).toBe(false);
    }
  });
});

describe("unlocked by the viewer's own journey progress", () => {
  test("levels 8, 9, 11 unlock the three legendaries, the goose needs three stars on all eleven", () => {
    expect(unlockedFromJourney({}).has("cardshark")).toBe(false);
    expect(unlockedFromJourney(upTo(7)).has("cardshark")).toBe(false);
    expect(unlockedFromJourney(upTo(8)).has("cardshark")).toBe(true);
    expect(unlockedFromJourney(upTo(8)).has("reaper")).toBe(false);
    expect(unlockedFromJourney(upTo(10)).has("lordshithead")).toBe(false);
    expect(unlockedFromJourney(upTo(11)).has("lordshithead")).toBe(true);
    expect(unlockedFromJourney(upTo(11)).has("goose")).toBe(false);
    expect(unlockedFromJourney(ALL_BEATEN).has("goose")).toBe(true);
  });

  test("a monthly title never unlocks a premium character", () => {
    expect(unlockedFromJourney({}).has("champ")).toBe(false);
  });
});

describe("level previews", () => {
  test("level 8 sheet before it is beaten hides Card Shark and the intro speaker; after, shows both", () => {
    const level = levelById(8)!;
    const shark = level.opponents.find((b) => b.avatar === "cardshark")!;
    const before = unlockedFromJourney(upTo(7));
    expect(opponentLook(shark, before).mystery).toBe(true);
    expect(speakerLabel(level, level.intro.speaker, before)).toBe(MYSTERY_NAME);
    const after = unlockedFromJourney(upTo(8));
    expect(opponentLook(shark, after)).toMatchObject({ mystery: false, name: "Card Shark" });
    expect(speakerLabel(level, level.intro.speaker, after)).toBe("Card Shark");
  });

  test("non-premium opponents are never hidden, on any level, for a new player", () => {
    const none = unlockedFromJourney({});
    for (const level of LEVELS) {
      for (const bot of level.opponents) {
        expect(opponentLook(bot, none).mystery).toBe(bot.avatar === "cardshark" || bot.avatar === "reaper" || bot.avatar === "lordshithead" || bot.avatar === "goose");
      }
    }
  });

  test("a speaker that is not an opponent is printed as given", () => {
    expect(speakerLabel(levelById(1)!, "Somebody Else", new Set())).toBe("Somebody Else");
  });
});
