import { describe, expect, it } from "vitest";
import {
  buildInviteMessage,
  canShareInvite,
  inviteBody,
  isAbortError,
  leagueInviteUrl,
  mailtoUrl,
  roomInviteUrl,
  rulesetShareUrl,
  shareData,
  smsUrl,
  telegramUrl,
  whatsappUrl,
} from "../share";

const URL_ = "https://www.shithead.eu/room/0b8f3c2e-1111-4222-8333-444455556666";
// Any pictograph or dingbat: the copy is emoji free.
const EMOJI = /[←-➿\u{1f000}-\u{1faff}️]/u;

describe("buildInviteMessage", () => {
  it("room: friendly, with the code as the fallback line and no link in the text", () => {
    const m = buildInviteMessage({ kind: "room", inviterName: "Pascal", roomCode: "k7qxbd" });
    expect(m.text).toBe("Pascal invites you to a game of Shithead. If the link does not open, use room code K7QXBD on shithead.eu.");
    expect(m.text).not.toMatch(/https?:/);
    expect(m.title).toBe("Join my Shithead table");
  });

  it("room: works without a name or a code", () => {
    expect(buildInviteMessage({ kind: "room" }).text).toBe("Join my Shithead table.");
  });

  it("league: names the league and the inviter", () => {
    expect(buildInviteMessage({ kind: "league", leagueName: "Friday Night", inviterName: "Mara" }).text).toBe(
      'Mara invites you to join the league "Friday Night" on Shithead.',
    );
    expect(buildInviteMessage({ kind: "league" }).text).toBe("Join my league on Shithead.");
  });

  it("cleans the name: whitespace, control characters and length", () => {
    const m = buildInviteMessage({ kind: "room", inviterName: "  Pa\n\tscal   van  " });
    expect(m.text.startsWith("Pa scal van invites")).toBe(true);
    const long = buildInviteMessage({ kind: "room", inviterName: "x".repeat(100) });
    expect(long.text.startsWith(`${"x".repeat(40)} invites`)).toBe(true);
    expect(buildInviteMessage({ kind: "room", inviterName: "   " }).text).toBe("Join my Shithead table.");
  });

  it("strips anything odd from the code", () => {
    expect(buildInviteMessage({ kind: "room", roomCode: " k7-q x&bd " }).text).toContain("room code K7QXBD on");
  });

  it("the fixed copy has no emoji and stays short", () => {
    for (const m of [
      buildInviteMessage({ kind: "room", inviterName: "Pascal", roomCode: "K7QXBD" }),
      buildInviteMessage({ kind: "league", leagueName: "Friday Night", inviterName: "Mara" }),
    ]) {
      expect(EMOJI.test(m.title + m.text)).toBe(false);
      expect(m.text.length).toBeLessThan(160);
    }
  });
});

describe("links", () => {
  const m = buildInviteMessage({ kind: "room", inviterName: "A&B", roomCode: "K7QXBD" });
  const body = inviteBody(m, URL_);

  it("joins the text and the link on a new line", () => {
    expect(body).toBe(`${m.text}\n${URL_}`);
  });

  it("shareData keeps the link out of the text", () => {
    expect(shareData(m, URL_)).toEqual({ title: m.title, text: m.text, url: URL_ });
  });

  it("whatsapp: wa.me with an encoded body that decodes back", () => {
    const link = whatsappUrl(m, URL_);
    expect(link.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(link.slice("https://wa.me/?text=".length))).toBe(body);
    expect(link).not.toContain(" ");
    expect(link).not.toContain("\n");
    expect(link).toContain("%26"); // the ampersand in the name must not split the query
  });

  it("mailto: subject and body with %20, never a plus", () => {
    const link = mailtoUrl(m, URL_);
    expect(link.startsWith("mailto:?subject=Join%20my%20Shithead%20table&body=")).toBe(true);
    expect(link).not.toContain("+");
    expect(decodeURIComponent(link.slice(link.indexOf("&body=") + "&body=".length))).toBe(body);
  });

  it("sms: the ?&body= form", () => {
    const link = smsUrl(m, URL_);
    expect(link.startsWith("sms:?&body=")).toBe(true);
    expect(decodeURIComponent(link.slice("sms:?&body=".length))).toBe(body);
  });

  it("telegram: url and text are separate parameters", () => {
    const link = new URL(telegramUrl(m, URL_));
    expect(link.origin + link.pathname).toBe("https://t.me/share/url");
    expect(link.searchParams.get("url")).toBe(URL_);
    expect(link.searchParams.get("text")).toBe(m.text);
  });

  it("encodes special characters (quotes, unicode, percent) without breaking", () => {
    const odd = buildInviteMessage({ kind: "league", leagueName: 'Café "100%" #1 ?x=y' });
    const target = "https://www.shithead.eu/leagues/join?code=abc123abc123";
    const link = whatsappUrl(odd, target);
    expect(decodeURIComponent(link.slice("https://wa.me/?text=".length))).toBe(inviteBody(odd, target));
    expect(link.split("?").length).toBe(2); // the only literal ? is the query start
  });
});

describe("canShareInvite", () => {
  const data = shareData(buildInviteMessage({ kind: "room" }), URL_);
  it("false without navigator or without share", () => {
    expect(canShareInvite(undefined, data)).toBe(false);
    expect(canShareInvite({}, data)).toBe(false);
  });
  it("true with share and no canShare (older iOS)", () => {
    expect(canShareInvite({ share: async () => {} }, data)).toBe(true);
  });
  it("follows canShare when it exists, and survives it throwing", () => {
    expect(canShareInvite({ share: async () => {}, canShare: () => false }, data)).toBe(false);
    expect(canShareInvite({ share: async () => {}, canShare: () => true }, data)).toBe(true);
    expect(
      canShareInvite(
        {
          share: async () => {},
          canShare: () => {
            throw new Error("x");
          },
        },
        data,
      ),
    ).toBe(false);
  });
});

describe("isAbortError", () => {
  it("is true only for AbortError", () => {
    expect(isAbortError(new DOMException("closed", "AbortError"))).toBe(true);
    expect(isAbortError({ name: "AbortError" })).toBe(true);
    expect(isAbortError(new Error("x"))).toBe(false);
    expect(isAbortError(null)).toBe(false);
    expect(isAbortError("AbortError")).toBe(false);
  });
});

describe("urls", () => {
  it("room link is origin plus /room/<id>, no name or code in it", () => {
    expect(roomInviteUrl("https://www.shithead.eu", "abc")).toBe("https://www.shithead.eu/room/abc");
  });
  it("public league shares its page, invite-only shares the code link for the admin only", () => {
    expect(leagueInviteUrl("https://x.eu", { id: "L1", visibility: "public", inviteCode: null })).toBe("https://x.eu/leagues/L1");
    expect(leagueInviteUrl("https://x.eu", { id: "L1", visibility: "invite_only", inviteCode: "abc123abc123" })).toBe(
      "https://x.eu/leagues/join?code=abc123abc123",
    );
    expect(leagueInviteUrl("https://x.eu", { id: "L1", visibility: "invite_only", inviteCode: null })).toBeNull();
  });
  it("a By request league shares its page, also for members who have no code", () => {
    expect(leagueInviteUrl("https://x.eu", { id: "L1", visibility: "request", inviteCode: null })).toBe("https://x.eu/leagues/L1");
    expect(leagueInviteUrl("https://x.eu", { id: "L1", visibility: "request", inviteCode: "abc123abc123" })).toBe("https://x.eu/leagues/L1");
  });
});

describe("ruleset invites (DEV-1282)", () => {
  const ID = "0b8f3c2e-1111-4222-8333-444455556666";

  it("rulesetShareUrl: the public page, with the referral code only when given", () => {
    expect(rulesetShareUrl("https://www.shithead.eu", ID)).toBe(`https://www.shithead.eu/rulesets/${ID}`);
    expect(rulesetShareUrl("https://www.shithead.eu", ID, "abcdefghjk")).toBe(`https://www.shithead.eu/rulesets/${ID}?ref=abcdefghjk`);
    expect(rulesetShareUrl("https://www.shithead.eu", ID, "not a code")).toBe(`https://www.shithead.eu/rulesets/${ID}`);
  });

  it("an invalid code (the alphabet has no i, l, o or u) is dropped, as for room and league links", () => {
    expect(rulesetShareUrl("https://www.shithead.eu", ID, "abcdefghij")).toBe(`https://www.shithead.eu/rulesets/${ID}`);
  });

  it("the message names the ruleset, never a person, and carries no link or ref", () => {
    const m = buildInviteMessage({ kind: "ruleset", rulesetName: "Chaos Night", inviterName: "Pascal" });
    expect(m.title).toBe("Try this Shithead ruleset");
    expect(m.text).toBe('Try the ruleset "Chaos Night" on Shithead.');
    expect(m.text).not.toContain("Pascal");
    expect(m.text).not.toMatch(/https?:|ref/);
    expect(buildInviteMessage({ kind: "ruleset" }).text).toBe("Try this ruleset on Shithead.");
    expect(buildInviteMessage({ kind: "ruleset", rulesetName: "Chaos Night" }, true).title).toBe("Try this Shedder ruleset");
  });

  it("room and league messages are unchanged", () => {
    expect(buildInviteMessage({ kind: "room" }).text).toBe("Join my Shithead table.");
    expect(buildInviteMessage({ kind: "league" }).text).toBe("Join my league on Shithead.");
  });
});
