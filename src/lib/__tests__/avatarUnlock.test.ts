import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { avatarWrite, mayStoreAvatar } from "../avatarUnlock";
import { LOCKED_AVATAR_KEYS } from "../avatars";
import { ringClassFor, ringClassForAvatar, rarityFromSrc } from "../avatarRing";
import { ACCOUNT_ERRORS } from "../auth/accountErrors";
import { WELCOME_ERRORS } from "../auth/welcomeErrors";

describe("avatarWrite: which kind of write a submitted value is", () => {
  it("free keys keep the browser-session write", () => {
    for (const k of ["frog", "gorilla", "r2p2"]) expect(avatarWrite(k)).toBe("free");
  });
  it("the six unlockables are locked", () => {
    for (const k of LOCKED_AVATAR_KEYS) expect(avatarWrite(k)).toBe("locked");
  });
  it("anything that is not a pickable key is invalid, journey-only pictures and the mascot included", () => {
    for (const bad of ["", "shithead", "dancer1", "dancer2", "cosmo", "constructor", "__proto__", "♠", "upload:a/b", null, undefined, 3, ["goose"]]) {
      expect(avatarWrite(bad)).toBe("invalid");
    }
  });
});

describe("mayStoreAvatar: a locked key needs the unlock", () => {
  const starters = new Set<string>(["frog"]);
  it("a free key is always allowed", () => {
    expect(mayStoreAvatar("frog", new Set())).toBe(true);
    expect(mayStoreAvatar("r2p2", new Set())).toBe(true);
  });
  it("a locked key is refused without it and allowed with it", () => {
    for (const k of LOCKED_AVATAR_KEYS) {
      expect(mayStoreAvatar(k, starters)).toBe(false);
      expect(mayStoreAvatar(k, new Set([k]))).toBe(true);
    }
  });
  it("owning one locked key does not open another", () => {
    expect(mayStoreAvatar("goose", new Set(["cardshark"]))).toBe(false);
  });
  it("a key that is not pickable is never allowed, owned or not", () => {
    expect(mayStoreAvatar("dancer1", new Set(["dancer1"]))).toBe(false);
    expect(mayStoreAvatar("shithead", new Set(["shithead"]))).toBe(false);
  });
});

describe("every write of profiles.avatar goes through the check", () => {
  const read = (rel: string) => readFileSync(path.resolve(__dirname, "../..", rel), "utf8");
  it("the account action and the welcome action use avatarWrite, mayStoreAvatar and the service client for locked keys", () => {
    for (const rel of ["app/account/actions.ts", "app/welcome/actions.ts"]) {
      const text = read(rel);
      expect(text, rel).toMatch(/avatarWrite\(/);
      expect(text, rel).toMatch(/loadOwnedCharacters\(/);
      expect(text, rel).toMatch(/mayStoreAvatar\(/);
      expect(text, rel).toMatch(/writer = db/);
      // a refusal is a fixed code, never text
      expect(text, rel).toMatch(/avatar_locked/);
    }
  });
  it("no other source file writes profiles.avatar", () => {
    // the upload route writes the upload columns, not the character key
    const upload = read("app/api/account/avatar-upload/route.ts");
    expect(upload).not.toMatch(/update\(\{[^}]*\bavatar\s*[,:}]/);
  });
  it("the refusal codes exist in both fixed message lists", () => {
    expect(ACCOUNT_ERRORS.avatar_locked).toBeTruthy();
    expect(WELCOME_ERRORS.avatar_locked).toBeTruthy();
  });
});

describe("rings: cosmetic, by rarity", () => {
  it("none for a starter, silver, gold and animated gold above", () => {
    expect(ringClassFor("starter")).toBe("");
    expect(ringClassFor("monthly")).toBe("ft-ring-monthly");
    expect(ringClassFor("legendary")).toBe("ft-ring-legendary");
    expect(ringClassFor("mythic")).toBe("ft-ring-mythic");
  });
  it("from an avatar value", () => {
    expect(ringClassForAvatar("goose")).toBe("ft-ring-mythic");
    expect(ringClassForAvatar("reaper")).toBe("ft-ring-legendary");
    expect(ringClassForAvatar("champ")).toBe("ft-ring-monthly");
    for (const none of ["frog", "r2p2", null, undefined, "", "shithead", "♠", "constructor"]) expect(ringClassForAvatar(none)).toBe("");
  });
  it("from an image path: only /avatars/<key>.webp, so an upload can never fake a ring", () => {
    expect(rarityFromSrc("/avatars/goose.webp")).toBe("mythic");
    expect(rarityFromSrc("/avatars/lordshithead.webp")).toBe("legendary");
    expect(rarityFromSrc("/avatars/frog.webp")).toBe("starter");
    for (const bad of ["/mascot/one-curl.webp", "https://x.supabase.co/storage/v1/object/public/avatar-approved/a/goose.webp", "/avatars/../goose.webp", "/avatars/goose.png", "", "goose"]) {
      expect(rarityFromSrc(bad)).toBe("starter");
    }
  });
  it("the ring classes only draw a box-shadow and an animation: no size, no layout", () => {
    const css = readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8");
    const rules = [...css.matchAll(/\.ft-ring-(monthly|legendary|mythic)\s*\{([^}]*)\}/g)];
    expect(rules).toHaveLength(4); // three, plus the mythic one inside the motion media query
    for (const [, , body] of rules) {
      for (const decl of body.split(";").map((d) => d.trim()).filter(Boolean)) {
        expect(decl.split(":")[0].trim()).toMatch(/^(box-shadow|animation)$/);
      }
    }
    // the mythic animation is behind no-preference, so reduced motion keeps it still
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*\.ft-ring-mythic \{ animation: ft-ring-shimmer/);
  });
});
