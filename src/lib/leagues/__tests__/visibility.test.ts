import { describe, expect, it } from "vitest";
import {
  acceptsRequests,
  allowsFreeJoin,
  confirmationFor,
  effectsFor,
  leagueAccess,
  levelOf,
  levelTransition,
  railPublicOf,
  viewerOf,
  type LeagueAccess,
  type LeagueLevel,
  type LeagueViewer,
} from "../visibility";

const STAMP = "2026-11-20T10:00:00Z";

type Cell = Pick<
  LeagueAccess,
  "roster" | "standings" | "rulesetVisible" | "live" | "rail" | "chatSend" | "joinKey" | "inviteCode" | "manage" | "start"
>;

const MEMBER: Cell = {
  roster: "all", standings: true, rulesetVisible: true, live: true, rail: true, chatSend: true,
  joinKey: "leave", inviteCode: false, manage: false, start: true,
};
const ADMIN: Cell = { ...MEMBER, joinKey: "none", inviteCode: true, manage: true };
const OUT_PRIVATE: Cell = {
  roster: "shown", standings: false, rulesetVisible: false, live: false, rail: false, chatSend: false,
  joinKey: "none", inviteCode: false, manage: false, start: false,
};

// Every cell of spec section 3: level x rail confirmation x viewer.
const MATRIX: { level: LeagueLevel; railAt: string | null; viewer: LeagueViewer; want: Cell }[] = [
  ...(["invite_only", "request", "public"] as const).flatMap((level) =>
    [null, STAMP].flatMap((railAt) => [
      { level, railAt, viewer: "member" as const, want: MEMBER },
      { level, railAt, viewer: "admin" as const, want: ADMIN },
    ]),
  ),
  { level: "invite_only", railAt: null, viewer: "outsider", want: OUT_PRIVATE },
  { level: "invite_only", railAt: STAMP, viewer: "outsider", want: OUT_PRIVATE },
  { level: "request", railAt: null, viewer: "outsider", want: { ...OUT_PRIVATE, joinKey: "request" } },
  { level: "request", railAt: STAMP, viewer: "outsider", want: { ...OUT_PRIVATE, joinKey: "request" } },
  {
    level: "public", railAt: null, viewer: "outsider",
    want: { ...OUT_PRIVATE, roster: "all", standings: true, rulesetVisible: true, joinKey: "join" },
  },
  {
    level: "public", railAt: STAMP, viewer: "outsider",
    want: { roster: "all", standings: true, rulesetVisible: true, live: true, rail: true, chatSend: true, joinKey: "join", inviteCode: false, manage: false, start: false },
  },
];

describe("leagueAccess matrix", () => {
  for (const { level, railAt, viewer, want } of MATRIX) {
    it(`${viewer} of ${level}${railAt ? " (rail confirmed)" : ""}`, () => {
      const a = leagueAccess(level, railAt, viewer);
      const { level: l, railPublic, ...cells } = a;
      expect(l).toBe(level);
      expect(railPublic).toBe(level === "public" && railAt !== null);
      expect(cells).toEqual(want);
    });
  }

  it("covers all 18 cells", () => expect(MATRIX).toHaveLength(18));

  it("never gives an outsider the join code or admin tools", () => {
    for (const level of ["invite_only", "request", "public"] as const) {
      const a = leagueAccess(level, STAMP, "outsider");
      expect(a.inviteCode || a.manage || a.start).toBe(false);
    }
  });

  it("treats an unknown stored level as invite_only (strictest)", () => {
    expect(levelOf("private")).toBe("invite_only");
    expect(levelOf(undefined)).toBe("invite_only");
    const a = leagueAccess("weird", STAMP, "outsider");
    expect(a).toMatchObject({ standings: false, rail: false, joinKey: "none", roster: "shown" });
  });

  it("ignores a rail stamp on a non-public league", () => {
    expect(railPublicOf("request", STAMP)).toBe(false);
    expect(railPublicOf("invite_only", STAMP)).toBe(false);
    expect(railPublicOf("public", null)).toBe(false);
    expect(railPublicOf("public", "")).toBe(false);
    expect(railPublicOf("public", STAMP)).toBe(true);
    expect(railPublicOf("public", new Date())).toBe(true);
  });
});

describe("level helpers", () => {
  it("viewerOf", () => {
    expect(viewerOf(false, false)).toBe("outsider");
    expect(viewerOf(true, false)).toBe("member");
    expect(viewerOf(true, true)).toBe("admin");
  });
  it("who may ask or join", () => {
    expect(acceptsRequests("request")).toBe(true);
    expect(acceptsRequests("public")).toBe(false);
    expect(acceptsRequests("invite_only")).toBe(false);
    expect(allowsFreeJoin("public")).toBe(true);
    expect(allowsFreeJoin("request")).toBe(false);
  });
  it("transitions and the confirmations they need", () => {
    expect(levelTransition("invite_only", "public")).toBe("to_public");
    expect(levelTransition("request", "public")).toBe("to_public");
    expect(levelTransition("public", "request")).toBe("from_public");
    expect(levelTransition("public", "invite_only")).toBe("from_public");
    expect(levelTransition("invite_only", "request")).toBe("private_switch");
    expect(levelTransition("request", "request")).toBe("none");
    expect(confirmationFor("to_public")).toBe("public");
    expect(confirmationFor("from_public")).toBe("downgrade");
    expect(confirmationFor("private_switch")).toBeNull();
    expect(effectsFor("private_switch")).toEqual([]);
    expect(effectsFor("to_public").length).toBeGreaterThan(0);
  });
});
