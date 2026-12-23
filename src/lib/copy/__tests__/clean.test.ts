import { describe, expect, it } from "vitest";
import {
  COPY,
  cleanCharacterName,
  cleanText,
  copyText,
  displayText,
  isCleanCopy,
  type CopyKey,
  vulgarLeft,
} from "../clean";
import { AVATARS, characterName } from "@/lib/avatars";
import { LEVELS } from "@/lib/journey/levels";
import { REWARD_INFO } from "@/lib/journey/rewards";
import { TIPS, WINDOW_LINES } from "@/lib/game/tips/catalogue";
import { PRACTICE_BOT_ROSTER } from "@/lib/game/practiceBots";
import * as rules from "../../../../content/rules";
import { PRIVACY } from "../../../../content/privacy";
import { TERMS } from "../../../../content/terms";
import { buildInviteMessage } from "@/lib/invites/share";
import { misplayToast } from "@/components/table/moments/eatCopy";
import { showdownText } from "@/components/table/moments/showdown";

/** Today's web strings, typed out once more here: the table must keep them byte for byte. */
const TODAY: Record<CopyKey, string> = {
  "site.name": "Shithead",
  "wordmark.nav": "SHITHEAD",
  "wordmark.top": "SHIT",
  "wordmark.bottom": "HEAD",
  "site.tagline": "All is fair in war and shit.",
  "site.title": "Play Shithead Online | shithead.eu",
  "site.manifestName": "Shithead — The Card Game",
  "og.alt": "Let's play shithead! All is fair in war and shit.",
  "og.word": "shithead!",
  "sticker.eat": "Eat shit!",
  "sticker.eatWrong": "Wrong card. Eat shit!",
  "sticker.eatAria": "Eat shit! You picked up the pile.",
  "toast.wrongCardNamed": "Wrong card. {name} eats shit!",
  "showdown.mineEat": "Haha, eat shit!",
  "joker.pill": "Will eat shit",
  "joker.label": "will eat shit",
  "balloon.lastCard": "SHITHEAD!",
  "gameover.officialMine": "You're the official shithead",
  "gameover.officialOther": "{name} is the official shithead",
  "gameover.mine": "You're the shithead",
  "gameover.badge": "Shithead",
  "series.word": "SHIT",
  "series.label": "SHIT series",
  "share.leagueTitle": "Join my league on Shithead",
  "share.leagueText": "Join {subject} on Shithead.",
  "share.leagueTextFrom": "{inviter} invites you to join {subject} on Shithead.",
  "share.roomOpening": "Join my Shithead table.",
  "share.roomOpeningFrom": "{inviter} invites you to a game of Shithead.",
  "og.rulesetKicker": "Shithead ruleset",
  "share.rulesetTitle": "Try this Shithead ruleset",
  "share.rulesetText": 'Try the ruleset "{ruleset}" on Shithead.',
  "share.rulesetTextBare": "Try this ruleset on Shithead.",
  "share.roomTitle": "Join my Shithead table",
};

describe("isCleanCopy", () => {
  it("is off by default", () => {
    expect(isCleanCopy()).toBe(false);
    expect(isCleanCopy({ env: undefined, userAgent: undefined })).toBe(false);
    expect(isCleanCopy({ env: "off", userAgent: "Mozilla/5.0" })).toBe(false);
    expect(isCleanCopy({ env: "", userAgent: null })).toBe(false);
  });
  it("is on for the build switch", () => {
    expect(isCleanCopy({ env: "on" })).toBe(true);
    expect(isCleanCopy({ env: "ON" })).toBe(false); // exactly "on"
  });
  it("is on for the wrapper's user agent token", () => {
    expect(isCleanCopy({ userAgent: "Mozilla/5.0 (iPhone) AppleWebKit Shedder/1.0" })).toBe(true);
    expect(isCleanCopy({ userAgent: "Shedder/2.3.1" })).toBe(true);
    expect(isCleanCopy({ userAgent: "Mozilla/5.0 shedder" })).toBe(false);
    expect(isCleanCopy({ userAgent: "Mozilla/5.0 Shedder" })).toBe(false); // the slash is part of the token
  });
});

describe("keyed copy table", () => {
  it("keeps every web string exactly as it is today", () => {
    for (const key of Object.keys(COPY) as CopyKey[]) {
      expect(COPY[key].web, key).toBe(TODAY[key]);
    }
    expect(Object.keys(TODAY).sort()).toEqual(Object.keys(COPY).sort());
  });
  it("renders the web strings with copy mode off, through the real call sites too", () => {
    expect(copyText("sticker.eat", false)).toBe("Eat shit!");
    expect(copyText("toast.wrongCardNamed", false, { name: "Bo" })).toBe("Wrong card. Bo eats shit!");
    expect(misplayToast("Bo")).toBe("Wrong card. Bo eats shit!");
    expect(misplayToast("A very long player name")).toBe("Wrong card, A very long player name!");
    expect(showdownText("you", "eat")).toBe("Haha, eat shit!");
    expect(showdownText("Bo", "eat")).toBe("Bo eats the pile");
    expect(buildInviteMessage({ kind: "room", inviterName: "Pascal", roomCode: "k7qxbd" }, false)).toEqual({
      title: "Join my Shithead table",
      text: "Pascal invites you to a game of Shithead. If the link does not open, use room code K7QXBD on shithead.eu.",
    });
    expect(buildInviteMessage({ kind: "league", leagueName: "Friday" }, false)).toEqual({
      title: "Join my league on Shithead",
      text: 'Join the league "Friday" on Shithead.',
    });
  });
  it("has a clean string with no vulgar word for every key, keeping the same slots", () => {
    for (const key of Object.keys(COPY) as CopyKey[]) {
      const clean = COPY[key].clean;
      expect(vulgarLeft(clean), key).toBeNull();
      expect(clean.match(/\{\w+\}/g) ?? [], key).toEqual(COPY[key].web.match(/\{\w+\}/g) ?? []);
      expect(clean, key).not.toBe(COPY[key].web);
    }
  });
  it("renders the clean strings with copy mode on", () => {
    expect(copyText("sticker.eat", true)).toBe("Take the pile!");
    expect(misplayToast("Bo", true)).toBe("Wrong card. Bo takes the pile!");
    expect(showdownText("you", "eat", true)).toBe("Haha, take the pile!");
    expect(buildInviteMessage({ kind: "room", roomCode: "K7QXBD" }, true).text).toBe(
      "Join my Shedder table. If the link does not open, use room code K7QXBD on shithead.eu.",
    );
    expect(buildInviteMessage({ kind: "league", inviterName: "Pascal", leagueName: "Friday" }, true).title).toBe(
      "Join my league on Shedder",
    );
  });
  it("agrees with the term list wherever both can speak", () => {
    // The text pass must not undo or fight the keyed strings: clean text is a fixed point.
    for (const key of Object.keys(COPY) as CopyKey[]) {
      expect(cleanText(COPY[key].clean), key).toBe(COPY[key].clean);
    }
  });
});

describe("cleanText", () => {
  it("returns text without a vulgar term untouched", () => {
    for (const s of ["", "Your turn", "Play the pile", "Visit www.shithead.eu", "noreply@shithead.eu"]) {
      expect(cleanText(s)).toBe(s);
    }
  });
  it("never touches the domain or addresses", () => {
    expect(cleanText("Open https://www.shithead.eu/rules and mail contact@shithead.eu")).toBe(
      "Open https://www.shithead.eu/rules and mail contact@shithead.eu",
    );
    expect(cleanText("Play Shithead on shithead.eu")).toBe("Play Shedder on shithead.eu");
  });
  it("turns the call-outs clean", () => {
    expect(cleanText("Eat shit!")).toBe("Take the pile!");
    expect(cleanText("Wrong card. Bo eats shit!")).toBe("Wrong card. Bo takes the pile!");
    expect(cleanText("Will eat shit")).toBe("Will take the pile");
    expect(cleanText("will eat shit")).toBe("will take the pile");
    expect(cleanText("EAT SHIT")).toBe("TAKE THE PILE");
    expect(cleanText("All is fair in war and shit.")).toBe("All is fair in war and cards.");
  });
  it("splits the product from the player who loses", () => {
    expect(cleanText("Play Shithead Online")).toBe("Play Shedder Online");
    expect(cleanText("You're the shithead")).toBe("You're the loser");
    expect(cleanText("Don't be the Shithead")).toBe("Don't be the loser");
    expect(cleanText("The last one holding cards is the Shithead.")).toBe("The last one holding cards is the loser.");
    expect(cleanText("Shithead of the month, November 2026")).toBe("Loser of the month, November 2026");
    expect(cleanText("Shithead finishes")).toBe("Last-place finishes");
    expect(cleanText("Shithead")).toBe("Last place");
    expect(cleanText("SHITHEAD")).toBe("LOSER");
    expect(cleanText("SHITHEAD!")).toBe("LAST CARD!");
    expect(cleanText("Shithead ×6")).toBe("Last place ×6");
    expect(cleanText("Join my Shithead table")).toBe("Join my Shedder table");
  });
  it("keeps the product name where 'the Shithead' is the game", () => {
    expect(cleanText("Play the Shithead card game with friends")).toBe("Play the Shedder card game with friends");
    expect(cleanText("One Curl, the Shithead mascot")).toBe("One Curl, the Shedder mascot");
    expect(cleanText("addressed only as 'Shithead' until")).toBe("addressed only as 'Loser' until");
    expect(cleanText("Office Shitheads")).toBe("Office Losers");
    expect(cleanText("Play nice, and don't be the shithead (the card kind is fine).")).toBe("Play nice, and don't be a sore loser.");
  });
  it("renames the characters", () => {
    expect(cleanText("Old fart")).toBe("Old Gramps");
    expect(cleanText("Lord Shithead")).toBe("Lord Shed");
    expect(cleanText("Tweaker")).toBe("Jitters");
  });
  it("keeps Grandma's festival story without the drug reference (DEV-1266)", () => {
    expect(cleanText("A royal prince gave them to me when I was high at a festival.")).toBe(
      "A royal prince gave them to me when I was dancing at a festival.",
    );
  });
  it("covers the series word and the poop emoji", () => {
    expect(cleanText("SHIT series")).toBe("SHED series");
    expect(cleanText("the next letter of S-H-I-T. First to spell SHIT is the official shithead.")).toBe(
      "the next letter of S-H-E-D. First to spell SHED is the official loser.",
    );
    expect(cleanText("Bo ate the pile \u{1F4A9}")).toBe("Bo ate the pile");
    expect(cleanText("\u{1F4A9}")).toBe("\u{1F62C}");
  });
  it("catches vulgar words nothing names", () => {
    expect(cleanText("what a shitty day, shit, crap")).toBe("what a messy day, mess, junk");
  });
  it("is idempotent", () => {
    for (const s of ["Eat shit! You picked up the pile.", "Shithead of the month", "Play Shithead", "the shithead"]) {
      expect(cleanText(cleanText(s))).toBe(cleanText(s));
    }
  });
  it("leaves text alone when clean copy is off", () => {
    expect(displayText("Eat shit!", false)).toBe("Eat shit!");
    expect(displayText("Eat shit!", true)).toBe("Take the pile!");
  });
});

describe("characters", () => {
  it("lists the names that need a clean variant, and only those", () => {
    const changed = AVATARS.filter((a) => cleanCharacterName(a.name, true) !== a.name).map((a) => `${a.name} -> ${cleanCharacterName(a.name, true)}`);
    expect(changed).toEqual(["Old fart -> Old Gramps", "Tweaker -> Jitters", "Lord Shithead -> Lord Shed"]);
  });
  it("is display only: the keys do not change, and the web name is the default", () => {
    expect(characterName("oldman")).toBe("Old fart");
    expect(characterName("oldman", true)).toBe("Old Gramps");
    expect(characterName("nobody", true)).toBeNull();
    expect(AVATARS.find((a) => a.name === "Old fart")?.key).toBe("oldman");
  });
});

/** Every string in a data structure. */
function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const v of value) strings(v, out);
  else if (value && typeof value === "object") for (const v of Object.values(value)) strings(v, out);
  return out;
}

describe("clean copy over the app's own text", () => {
  const corpus: Record<string, unknown> = {
    rules,
    tips: TIPS,
    windowLines: WINDOW_LINES,
    journey: LEVELS,
    rewards: REWARD_INFO,
    characters: AVATARS,
    practiceBots: PRACTICE_BOT_ROSTER,
    privacy: PRIVACY,
    terms: TERMS,
  };
  for (const [name, data] of Object.entries(corpus)) {
    it(`leaves nothing vulgar in ${name}`, () => {
      const all = strings(data);
      expect(all.length).toBeGreaterThan(0);
      // Ids, slugs and file paths are never shown, so they are not copy.
      const shown = all.filter((s) => !/^[a-z][a-zA-Z0-9.-]*$/.test(s) && !s.startsWith("/"));
      for (const s of shown) expect(vulgarLeft(cleanText(s)), s).toBeNull();
    });
  }
  it("changes nothing in web copy: the strings are only read, never rewritten", () => {
    const before = JSON.stringify([TIPS, LEVELS, AVATARS]);
    for (const s of strings([TIPS, LEVELS, AVATARS])) cleanText(s);
    expect(JSON.stringify([TIPS, LEVELS, AVATARS])).toBe(before);
  });
});
