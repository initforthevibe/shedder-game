import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  GO_PUBLIC_COPY,
  RAIL_PUBLIC_COPY,
  VISIBILITY_HELP,
  VISIBILITY_LABEL,
  askAgainLabel,
  closedAccess,
  detailExtras,
  leavePublicCopy,
  levelChange,
  myProfileLeaguesOf,
  outsiderKey,
  profileLeaguesOf,
  requestStateFor,
  rosterNote,
  type MyJoinRequest,
} from "../privacy";
import { leagueErrorMessage } from "../view";

const NOW = new Date("2026-11-20T12:00:00Z");
const DAY = 86_400_000;
const iso = (offsetDays: number) => new Date(NOW.getTime() + offsetDays * DAY).toISOString();

function row(over: Partial<MyJoinRequest>): MyJoinRequest {
  return { id: "r1", leagueId: "L", leagueName: "League", status: "pending", createdAt: iso(-1), decidedAt: null, ...over };
}

describe("level names and help", () => {
  it("uses the three owner names and never the word Private", () => {
    expect(VISIBILITY_LABEL).toEqual({ invite_only: "Invite only", request: "By request", public: "Public" });
    for (const text of [...Object.values(VISIBILITY_LABEL), ...Object.values(VISIBILITY_HELP)]) expect(text).not.toMatch(/private/i);
  });
});

describe("detailExtras", () => {
  it("reads the viewer-shaped answer", () => {
    const x = detailExtras(
      {
        viewer: "outsider",
        access: { roster: "shown", standings: true, rulesetVisible: true, live: false, rail: false, chatSend: false, joinKey: "join" },
        memberCount: 9,
        league: { railPublic: true },
        showOnProfile: true,
        request: { kind: "pending", id: "r9", since: "2026-11-19T00:00:00Z" },
        pendingRequests: 2,
      },
      { isMember: false, isAdmin: false },
    );
    expect(x.viewer).toBe("outsider");
    expect(x.access.standings).toBe(true);
    expect(x.access.live).toBe(false);
    expect(x.memberCount).toBe(9);
    expect(x.railPublic).toBe(true);
    expect(x.showOnProfile).toBe(true);
    expect(x.request).toEqual({ kind: "requested", requestId: "r9" });
    expect(x.pendingRequests).toBe(2);
  });

  it("reads a declined request and defaults to none", () => {
    expect(detailExtras({ request: { kind: "declined", id: "r", until: "2026-12-01T00:00:00Z" } }, { isMember: false, isAdmin: false }).request).toEqual({
      kind: "declined",
      until: "2026-12-01T00:00:00Z",
    });
    expect(detailExtras({ request: { kind: "none" } }, { isMember: false, isAdmin: false }).request).toEqual({ kind: "none" });
  });

  it("an outsider with no access block gets nothing: standings, ruleset and live stay closed", () => {
    const x = detailExtras({}, { isMember: false, isAdmin: false });
    expect(x.viewer).toBe("outsider");
    expect(x.access).toEqual(closedAccess("outsider"));
    expect(x.access.standings || x.access.rulesetVisible || x.access.live || x.access.rail || x.access.chatSend).toBe(false);
    expect(x.access.joinKey).toBe("none");
  });

  it("a malformed access block falls back to the closed value, field by field", () => {
    const x = detailExtras({ viewer: "outsider", access: { standings: "yes", live: 1, joinKey: "root" } }, { isMember: false, isAdmin: false });
    expect(x.access).toEqual(closedAccess("outsider"));
  });

  it("falls back to isMember / isAdmin when the loader has no viewer", () => {
    expect(detailExtras({}, { isMember: true, isAdmin: false }).viewer).toBe("member");
    expect(detailExtras({}, { isMember: true, isAdmin: true }).viewer).toBe("admin");
  });

  it("railPublic is false until the admin confirmed", () => {
    expect(detailExtras({ league: { railPublic: false } }, { isMember: true, isAdmin: true }).railPublic).toBe(false);
    expect(detailExtras({ league: { railPublic: true } }, { isMember: true, isAdmin: true }).railPublic).toBe(true);
  });
});

describe("outsiderKey (the action key per level)", () => {
  const none = { kind: "none" } as const;
  it("Invite only has no key, only a note", () => {
    expect(outsiderKey("invite_only", "none", none)).toEqual({ kind: "note", text: "Invite only" });
  });
  it("By request: Request, Requested, Declined", () => {
    expect(outsiderKey("request", "request", none)).toEqual({ kind: "request" });
    expect(outsiderKey("request", "request", { kind: "requested", requestId: "r" })).toEqual({ kind: "requested" });
    expect(outsiderKey("request", "request", { kind: "declined", until: "x" })).toEqual({ kind: "declined", until: "x" });
  });
  it("Public: Join", () => {
    expect(outsiderKey("public", "join", none)).toEqual({ kind: "join" });
  });
  it("the stored level wins over a stale key: an Invite only league never shows Request", () => {
    expect(outsiderKey("invite_only", "request", none).kind).toBe("note");
  });
});

describe("requestStateFor", () => {
  it("none without a row", () => {
    expect(requestStateFor([], "L", NOW)).toEqual({ kind: "none" });
    expect(requestStateFor([row({ leagueId: "other" })], "L", NOW)).toEqual({ kind: "none" });
  });
  it("pending is requested, until it expires after 30 days", () => {
    expect(requestStateFor([row({})], "L", NOW)).toEqual({ kind: "requested", requestId: "r1" });
    expect(requestStateFor([row({ createdAt: iso(-31) })], "L", NOW)).toEqual({ kind: "none" });
  });
  it("declined waits 14 days from the answer, then the key is back", () => {
    const declined = row({ status: "declined", decidedAt: iso(-3) });
    const s = requestStateFor([declined], "L", NOW);
    expect(s.kind).toBe("declined");
    expect(requestStateFor([row({ status: "declined", decidedAt: iso(-15) })], "L", NOW)).toEqual({ kind: "none" });
  });
  it("uses the server's cooldownUntil when it sends one", () => {
    expect(requestStateFor([row({ status: "declined", decidedAt: iso(-1), cooldownUntil: iso(-0.1) })], "L", NOW)).toEqual({ kind: "none" });
    expect(requestStateFor([row({ status: "declined", decidedAt: iso(-20), cooldownUntil: iso(2) })], "L", NOW).kind).toBe("declined");
  });
});

describe("labels", () => {
  it("askAgainLabel", () => {
    expect(askAgainLabel(iso(3), NOW)).toBe("Ask again in 3 days");
    expect(askAgainLabel(iso(0.5), NOW)).toBe("Ask again tomorrow");
    expect(askAgainLabel(iso(-1), NOW)).toBe("Ask again today");
    expect(askAgainLabel("nope", NOW)).toBe("Ask again later");
  });
  it("rosterNote explains the gap between the total and the list", () => {
    expect(rosterNote(8, 8)).toBe("8 members.");
    expect(rosterNote(8, 0)).toMatch(/8 members\. Members choose/);
    expect(rosterNote(8, 3)).toMatch(/8 members, 3 shown/);
    expect(rosterNote(null, 2)).toMatch(/Only members who show/);
    expect(rosterNote(1, 1)).toBe("1 member.");
  });
});

describe("level changes and their sheets", () => {
  it("classifies every pair", () => {
    expect(levelChange("invite_only", "public")).toBe("toPublic");
    expect(levelChange("request", "public")).toBe("toPublic");
    expect(levelChange("public", "request")).toBe("leavePublic");
    expect(levelChange("public", "invite_only")).toBe("leavePublic");
    expect(levelChange("invite_only", "request")).toBe("plain");
    expect(levelChange("request", "invite_only")).toBe("plain");
    expect(levelChange("public", "public")).toBe("same");
  });

  it("the Public sheet says what it exposes", () => {
    const text = GO_PUBLIC_COPY.lines.join(" ");
    for (const word of ["standings", "watch", "chat", "join"]) expect(text).toMatch(new RegExp(word, "i"));
    expect(text).toMatch(/guest/i);
  });

  it("the leave-Public sheet says the code rotates and watchers lose access", () => {
    for (const to of ["request", "invite_only"] as const) {
      const text = leavePublicCopy(to).lines.join(" ");
      expect(text).toMatch(/code changes/i);
      expect(text).toMatch(/watching now lose access/i);
      expect(text).toMatch(/stay members/i);
    }
    expect(leavePublicCopy("invite_only").lines.join(" ")).toMatch(/requests close/i);
  });

  it("the watching prompt promises no hidden cards and a way back", () => {
    const text = RAIL_PUBLIC_COPY.lines.join(" ");
    expect(text).toMatch(/hidden cards/i);
    expect(text).toMatch(/switch to a private level/i);
  });
});

describe("profile lists", () => {
  it("profileLeaguesOf keeps name and level only, and drops bad rows", () => {
    const list = profileLeaguesOf({
      leagues: [
        { id: "a", name: "One", level: "request", role: "admin", memberCount: 4 },
        { id: "b", name: "Two", level: "private" },
        { id: 3, name: "Three", level: "public" },
        null,
      ],
    });
    expect(list).toEqual([{ id: "a", name: "One", level: "request" }]);
    expect(profileLeaguesOf(undefined)).toEqual([]);
    expect(profileLeaguesOf({ leagues: "x" })).toEqual([]);
  });
  it("caps at 25", () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ id: `i${i}`, name: `L${i}`, level: "public" }));
    expect(profileLeaguesOf({ leagues: many })).toHaveLength(25);
  });
  it("myProfileLeaguesOf leaves out rows that carry no choice", () => {
    const rows = myProfileLeaguesOf({
      leagues: [
        { id: "a", name: "A", visibility: "public", showOnProfile: false },
        { id: "b", name: "B", visibility: "public" },
      ],
    });
    expect(rows).toEqual([{ id: "a", name: "A", visibility: "public", showOnProfile: false }]);
  });
});

describe("fixed error copy for the new codes", () => {
  it("never echoes server text", () => {
    const msgs = [
      leagueErrorMessage("request", 409, null, "use_join"),
      leagueErrorMessage("request", 409, null, "cooldown"),
      leagueErrorMessage("request", 409, null, "too_many_requests"),
      leagueErrorMessage("request", 409, null, "request_limit"),
      leagueErrorMessage("request", 404),
      leagueErrorMessage("withdrawRequest", 404),
      leagueErrorMessage("requests", 404),
      leagueErrorMessage("decideRequest", 409, "full"),
      leagueErrorMessage("decideRequest", 409, "membershipLimit"),
      leagueErrorMessage("setLevel", 422),
      leagueErrorMessage("setLevel", 404),
      leagueErrorMessage("showOnProfile", 404),
    ];
    for (const m of msgs) {
      expect(m.length).toBeGreaterThan(15);
      expect(m).not.toMatch(/confirm_required|use_join|too_many|unauthorized|forbidden|failed to/i);
    }
    expect(new Set(msgs).size).toBeGreaterThanOrEqual(10);
  });
  it("an unknown code falls back to the generic line", () => {
    expect(leagueErrorMessage("request", 409, null, "something_new")).toBe(leagueErrorMessage("request", 500));
  });
  it("has a fallback for each new action", () => {
    for (const a of ["request", "withdrawRequest", "myRequests", "requests", "decideRequest", "setLevel", "showOnProfile"] as const) {
      expect(leagueErrorMessage(a, 500).length).toBeGreaterThan(10);
      expect(leagueErrorMessage(a, "network")).toMatch(/reach/i);
    }
  });
});

describe("league pages are not indexed", () => {
  const app = path.resolve(__dirname, "../../../app/leagues");
  for (const file of ["[id]/page.tsx", "browse/page.tsx", "join/page.tsx", "new/page.tsx"]) {
    it(file, () => {
      const text = readFileSync(path.join(app, file), "utf8");
      expect(text).toMatch(/robots: \{ index: false, follow: false \}/);
    });
  }
});
