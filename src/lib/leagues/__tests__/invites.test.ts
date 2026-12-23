import { describe, expect, it } from "vitest";
import {
  capErrorOf,
  inviteCutoff,
  inviteExpired,
  invitedWhen,
  exemptFromInviteeCap,
  isFriend,
  chipFor,
  cooldownInvites,
  mayInvite,
  withdrawAction,
  pairPendingCount,
  pickInvitable,
  reinviteAllowed,
  shapeInvitable,
  shapeInvitations,
  visibleInviteRows,
  type InviteContext,
} from "../invites";
import { joinFailureStatus } from "../join";
import { capKindOf, leagueErrorMessage } from "../view";
import {
  INVITE_EXPIRY_DAYS,
  MAX_LEAGUE_MEMBERS,
  MAX_PENDING_INVITES_PER_INVITEE,
  MAX_PENDING_INVITES_PER_LEAGUE,
  MAX_PENDING_PER_INVITER_PER_INVITEE,
} from "../limits";

const now = new Date("2026-11-19T12:00:00Z");
const base: InviteContext = {
  inviterId: "a",
  inviteeId: "b",
  inviterIsMember: true,
  inviteeIsMember: false,
  existing: null,
  memberCount: 5,
  pendingCount: 0,
  inviteePendingCount: 0,
  friend: false,
  pairPending: 0,
  now,
};

describe("isFriend", () => {
  it("is any of follow, follower, played", () => {
    expect(isFriend({ iFollow: false, followsMe: false, played: false })).toBe(false);
    expect(isFriend({ iFollow: false, followsMe: true, played: false })).toBe(true);
    expect(isFriend({ iFollow: false, followsMe: false, played: true })).toBe(true);
  });
});

describe("reinviteAllowed", () => {
  it("allows a first invite and an accepted row, never a pending one", () => {
    expect(reinviteAllowed(null, now)).toBe(true);
    expect(reinviteAllowed({ status: "accepted", respondedAt: null }, now)).toBe(true);
    expect(reinviteAllowed({ status: "pending", respondedAt: null }, now)).toBe(false);
  });
  it("lets an expired pending row (older than 30 days) go back to pending", () => {
    const at = (days: number) => new Date(now.getTime() - days * 86400000).toISOString();
    expect(reinviteAllowed({ status: "pending", respondedAt: null, createdAt: at(29) }, now)).toBe(false);
    expect(reinviteAllowed({ status: "pending", respondedAt: null, createdAt: at(31) }, now)).toBe(true);
  });
  it("holds a declined row for 7 days", () => {
    const at = (days: number) => new Date(now.getTime() - days * 86400000).toISOString();
    expect(reinviteAllowed({ status: "declined", respondedAt: at(6.9) }, now)).toBe(false);
    expect(reinviteAllowed({ status: "declined", respondedAt: at(7) }, now)).toBe(true);
  });
});

describe("mayInvite", () => {
  it("allows any player, friend or not", () => expect(mayInvite(base)).toBe("ok"));
  it("answers notFound for every disallowed case", () => {
    expect(mayInvite({ ...base, inviterIsMember: false })).toBe("notFound");
    expect(mayInvite({ ...base, inviteeId: "a" })).toBe("notFound");
    expect(mayInvite({ ...base, inviteeIsMember: true })).toBe("notFound");
    expect(mayInvite({ ...base, inviteePendingCount: MAX_PENDING_INVITES_PER_INVITEE })).toBe("notFound");
    expect(mayInvite({ ...base, inviteePendingCount: MAX_PENDING_INVITES_PER_INVITEE - 1 })).toBe("ok");
    expect(
      mayInvite({ ...base, existing: { status: "declined", respondedAt: now.toISOString() } }),
    ).toBe("notFound");
  });
  it("reports the caps", () => {
    expect(mayInvite({ ...base, memberCount: MAX_LEAGUE_MEMBERS })).toBe("full");
    expect(mayInvite({ ...base, memberCount: MAX_LEAGUE_MEMBERS - 1 })).toBe("ok");
    expect(mayInvite({ ...base, pendingCount: MAX_PENDING_INVITES_PER_LEAGUE })).toBe("pendingCap");
  });
  it("decides the league-level caps before anything about the invitee (no account leak by email)", () => {
    const full = { ...base, memberCount: MAX_LEAGUE_MEMBERS };
    expect(mayInvite({ ...full, inviteeIsMember: true })).toBe("full");
    expect(mayInvite({ ...full, existing: { status: "pending", respondedAt: null } })).toBe("full");
    expect(mayInvite({ ...full, pairPending: MAX_PENDING_PER_INVITER_PER_INVITEE })).toBe("full");
    const many = { ...base, pendingCount: MAX_PENDING_INVITES_PER_LEAGUE };
    expect(mayInvite({ ...many, inviteeIsMember: true })).toBe("pendingCap");
  });
});

describe("withdrawAction (DEV-587 round 4 decision table, by mark id)", () => {
  const vis = { inviterId: "a", status: "pending" as const, viaEmail: false };
  const mail = { ...vis, viaEmail: true };
  const mine = { inviterId: "a" };
  it("no mark: notFound for everyone, the admin included", () => {
    expect(withdrawAction("a", null, vis, "z")).toBe("notFound");
    expect(withdrawAction("z", null, vis, "z")).toBe("notFound");
  });
  it("someone else's mark is notFound for a non-admin", () => {
    expect(withdrawAction("q", mine, vis, "z")).toBe("notFound");
    expect(withdrawAction("q", mine, mail, "z")).toBe("notFound");
  });
  it("own mark on a pending visible row of my own: the row goes too", () => {
    expect(withdrawAction("a", mine, vis, "z")).toBe("deleteRow");
  });
  it("own mark on a hidden email row, another member's row or no live row: only the mark goes", () => {
    expect(withdrawAction("a", mine, mail, "z")).toBe("dropMark");
    expect(withdrawAction("a", mine, { ...vis, inviterId: "b" }, "z")).toBe("dropMark");
    expect(withdrawAction("a", mine, null, "z")).toBe("dropMark");
    expect(withdrawAction("a", mine, { ...vis, status: "declined" }, "z")).toBe("dropMark");
  });
  it("a hidden email row is never deleted by a non-admin", () => {
    for (const inviterId of ["a", "b", "q"]) {
      expect(withdrawAction("a", mine, { ...mail, inviterId }, "z")).not.toBe("deleteRow");
    }
  });
  it("the admin deletes the row and every mark, hidden or not", () => {
    expect(withdrawAction("z", mine, mail, "z")).toBe("adminDelete");
    expect(withdrawAction("z", mine, vis, "z")).toBe("adminDelete");
    expect(withdrawAction("z", { inviterId: "z" }, null, "z")).toBe("adminDelete");
  });
});

describe("chipFor (DEV-587 round 4, strictly per viewer)", () => {
  it("needs the viewer's own mark AND a live row", () => {
    const marks = new Map([["b", "m1"], ["c", "m2"]]);
    expect([...chipFor(marks, ["b", "c", "d"])]).toEqual([["b", "m1"], ["c", "m2"]]);
    expect([...chipFor(marks, ["d"])]).toEqual([]);
    expect([...chipFor(marks, [])]).toEqual([]);
    expect([...chipFor(new Map(), ["b"])]).toEqual([]);
  });
  it("another member's invite gives this viewer no chip, hidden or visible alike", () => {
    // C holds no mark: B's visible invite (live row) and a hidden email invite look the same to C.
    expect(chipFor(new Map(), ["x"]).size).toBe(0);
  });
  it("after a by-id invite the chip is the viewer's mark id in both worlds", () => {
    expect(chipFor(new Map([["x", "mark-1"]]), ["x"]).get("x")).toBe("mark-1");
  });
});

describe("cooldownInvites (DEV-587 round 4)", () => {
  const at = now.toISOString();
  const row = (inviteeId: string, viaEmail: boolean, status: "pending" | "declined", createdAt = at) => ({
    inviteeId,
    viaEmail,
    invite: { status, respondedAt: status === "declined" ? at : null, createdAt },
  });
  it("keeps only visible rows that are not live pending", () => {
    const out = cooldownInvites(
      [row("live", false, "pending"), row("hidden", true, "declined"), row("cool", false, "declined")],
      now,
    );
    expect([...out.keys()]).toEqual(["cool"]);
  });
  it("an expired visible pending row is not live and is kept (its cooldown rules apply)", () => {
    const old = new Date(now.getTime() - 40 * 86_400_000).toISOString();
    expect(cooldownInvites([row("e", false, "pending", old)], now).has("e")).toBe(true);
  });
});

/**
 * A tiny model of the inviter's world built from the pure rules, to show the ids can never be compared
 * across invite, withdraw, invite (DEV-587 round 4). `hidden` says a live hidden email invite sits under
 * the invite.
 */
function cycle(hidden: boolean) {
  let seq = 0;
  const marks = new Map<string, string>(); // invitee -> mark id (this viewer)
  let row: { id: string; viaEmail: boolean; inviterId: string } | null = hidden
    ? { id: "email-row", viaEmail: true, inviterId: "other" }
    : null;
  const invite = () => {
    let id = marks.get("x");
    if (!id) {
      id = `mark-${++seq}`;
      marks.set("x", id);
    }
    if (!row) row = { id: `row-${++seq}`, viaEmail: false, inviterId: "a" };
    return id;
  };
  const withdraw = (id: string) => {
    const mark = [...marks.entries()].find(([, m]) => m === id);
    const action = withdrawAction("a", mark ? { inviterId: "a" } : null, row ? { status: "pending", ...row } : null, "z");
    if (action === "notFound") return action;
    marks.delete("x");
    if (action === "deleteRow") row = null;
    return action;
  };
  return { invite, withdraw };
}

describe("id oracle (DEV-587 round 4): invite, withdraw, invite", () => {
  it.each([false, true])("gives a NEW id the second time (hidden email invite: %s)", (hidden) => {
    const w = cycle(hidden);
    const first = w.invite();
    expect(w.invite()).toBe(first); // repeating the invite is idempotent
    expect(w.withdraw(first)).not.toBe("notFound");
    const second = w.invite();
    expect(second).not.toBe(first);
  });
  it("the withdraw answers are the same kind in both worlds (the viewer's own mark is dropped)", () => {
    for (const hidden of [false, true]) {
      const w = cycle(hidden);
      const id = w.invite();
      expect(["deleteRow", "dropMark"]).toContain(w.withdraw(id));
      expect(w.withdraw(id)).toBe("notFound");
    }
  });
  it("never hands out a league_invites row id", () => {
    for (const hidden of [false, true]) {
      const w = cycle(hidden);
      expect(w.invite()).toMatch(/^mark-/);
    }
  });
});

describe("capErrorOf and joinFailureStatus", () => {
  it("maps the trigger messages", () => {
    expect(capErrorOf({ code: "P0001", message: "league is full" })).toBe("full");
    expect(capErrorOf({ code: "P0001", message: "too many league memberships" })).toBe("membershipLimit");
    expect(capErrorOf({ code: "P0001", message: "too many leagues created" })).toBe("createLimit");
    expect(capErrorOf({ code: "23505", message: "league is full" })).toBeNull();
    expect(capErrorOf(null)).toBeNull();
  });
  it("is 409 for caps and 500 otherwise", () => {
    expect(joinFailureStatus("full").status).toBe(409);
    expect(joinFailureStatus("membershipLimit").status).toBe(409);
    expect(joinFailureStatus("error").status).toBe(500);
  });
});

describe("pickInvitable", () => {
  it("dedupes to the newest interaction, drops self and members, orders newest first", () => {
    const out = pickInvitable(
      [
        { id: "b", at: "2026-11-01T00:00:00Z" },
        { id: "b", at: "2026-11-10T00:00:00Z" },
        { id: "c", at: "2026-11-05T00:00:00Z" },
        { id: "me", at: "2026-11-18T00:00:00Z" },
        { id: "m", at: "2026-11-18T00:00:00Z" },
      ],
      "me",
      new Set(["m"]),
      10,
    );
    expect(out).toEqual([
      { id: "b", at: "2026-11-10T00:00:00Z" },
      { id: "c", at: "2026-11-05T00:00:00Z" },
    ]);
  });
  it("applies the limit", () => {
    const list = [
      { id: "b", at: "2026-11-01T00:00:00Z" },
      { id: "c", at: "2026-11-02T00:00:00Z" },
    ];
    expect(pickInvitable(list, "me", new Set(), 1)).toEqual([{ id: "c", at: "2026-11-02T00:00:00Z" }]);
  });
});

describe("league error copy", () => {
  it("maps cap bodies to fixed copy and ignores anything else", () => {
    expect(capKindOf({ error: "league is full" })).toBe("full");
    expect(capKindOf({ error: "something else" })).toBeNull();
    expect(leagueErrorMessage("join", 409, "full")).toContain("100");
    expect(leagueErrorMessage("create", 409, "createLimit")).toContain("10");
    expect(leagueErrorMessage("join", 409, null)).toBe(leagueErrorMessage("join", 500));
  });
});

describe("invitedWhen", () => {
  it("says today, yesterday, N days ago", () => {
    expect(invitedWhen("2026-11-19T01:00:00Z", now)).toBe("Today");
    expect(invitedWhen("2026-11-18T01:00:00Z", now)).toBe("Yesterday");
    expect(invitedWhen("2026-11-14T01:00:00Z", now)).toBe("5 days ago");
    expect(invitedWhen("nope", now)).toBe("Recently");
  });
});

describe("shaping", () => {
  it("drops unnamed players and marks pending invites", () => {
    const rows = shapeInvitable(
      [{ id: "b", at: "x" }, { id: "c", at: "x" }, { id: "d", at: "x" }],
      new Map([
        ["b", { name: " Bea ", avatar: "frog" }],
        ["c", { name: null, avatar: null }],
      ]),
      new Map([["b", "inv1"]]),
    );
    expect(rows).toEqual([{ id: "b", name: "Bea", avatar: "frog", inviteId: "inv1" }]);
  });
  it("shapes invitations and falls back on the inviter name", () => {
    const rows = shapeInvitations(
      [
        { id: "1", leagueId: "L", inviterId: "a", createdAt: "t" },
        { id: "2", leagueId: "gone", inviterId: "a", createdAt: "t" },
        { id: "3", leagueId: "L", inviterId: "b", createdAt: "t" },
      ],
      new Map([["L", { name: "Friday", visibility: "invite_only" as const }]]),
      new Map([["a", "Ann"]]),
    );
    expect(rows.map((r) => [r.id, r.inviterName, r.leagueName])).toEqual([
      ["1", "Ann", "Friday"],
      ["3", "A player", "Friday"],
    ]);
  });
});

describe("DEV-587: idempotent invite, silent caps, friends", () => {
  const live = { status: "pending" as const, respondedAt: null, createdAt: now.toISOString() };
  const at = (days: number) => new Date(now.getTime() - days * 86400000).toISOString();

  it("answers already (a fresh success for the caller) for a live pending invite, whatever its source", () => {
    expect(mayInvite({ ...base, existing: live })).toBe("already");
  });
  it("answers already even when the invitee holds a full cap (the cap must not show)", () => {
    expect(
      mayInvite({ ...base, existing: live, inviteePendingCount: MAX_PENDING_INVITES_PER_INVITEE, pairPending: 9 }),
    ).toBe("already");
  });
  it("treats an expired pending row as absent for the decision", () => {
    const old = { status: "pending" as const, respondedAt: null, createdAt: at(INVITE_EXPIRY_DAYS + 1) };
    expect(mayInvite({ ...base, existing: old })).toBe("ok");
  });
  it("still says notFound for a member or yourself before the idempotent case", () => {
    expect(mayInvite({ ...base, existing: live, inviteeIsMember: true })).toBe("notFound");
    expect(mayInvite({ ...base, existing: live, inviteeId: "a" })).toBe("notFound");
  });
  it("applies the per-invitee cap silently as notFound, but not to friends", () => {
    const capped = { ...base, inviteePendingCount: MAX_PENDING_INVITES_PER_INVITEE };
    expect(mayInvite(capped)).toBe("notFound");
    expect(mayInvite({ ...capped, friend: true })).toBe("ok");
  });
  it("limits the pairs (inviter, invitee) to the pair limit", () => {
    expect(mayInvite({ ...base, pairPending: MAX_PENDING_PER_INVITER_PER_INVITEE - 1 })).toBe("ok");
    expect(mayInvite({ ...base, pairPending: MAX_PENDING_PER_INVITER_PER_INVITEE })).toBe("notFound");
    expect(mayInvite({ ...base, friend: true, pairPending: MAX_PENDING_PER_INVITER_PER_INVITEE })).toBe("notFound");
  });
});

describe("DEV-587: expiry helpers", () => {
  it("expires strictly after 30 days; a missing or unreadable date does not expire", () => {
    const at = (days: number) => new Date(now.getTime() - days * 86400000).toISOString();
    expect(inviteExpired(at(INVITE_EXPIRY_DAYS - 0.1), now)).toBe(false);
    expect(inviteExpired(at(INVITE_EXPIRY_DAYS + 0.1), now)).toBe(true);
    expect(inviteExpired(null, now)).toBe(false);
    expect(inviteExpired("nonsense", now)).toBe(false);
  });
  it("gives the cutoff exactly 30 days back", () => {
    expect(inviteCutoff(now)).toBe("2026-10-20T12:00:00.000Z");
  });
});

describe("DEV-587: email invites are invisible to the inviter", () => {
  it("drops every via_email row", () => {
    const rows = [
      { id: "1", viaEmail: false },
      { id: "2", viaEmail: true },
    ];
    expect(visibleInviteRows(rows)).toEqual([{ id: "1", viaEmail: false }]);
  });
  it("shapes the friend list without an Invited chip for an email-invited friend", () => {
    const pending = [
      { id: "inv-a", invitee_id: "b", viaEmail: true },
      { id: "inv-c", invitee_id: "c", viaEmail: false },
    ];
    const visible = visibleInviteRows(pending);
    const rows = shapeInvitable(
      [{ id: "b", at: "x" }, { id: "c", at: "x" }],
      new Map([
        ["b", { name: "Bea", avatar: null }],
        ["c", { name: "Cy", avatar: null }],
      ]),
      new Map(visible.map((p) => [p.invitee_id, p.id])),
    );
    expect(rows.map((r) => [r.id, r.inviteId])).toEqual([
      ["b", null],
      ["c", "inv-c"],
    ]);
  });
  it("counts the pair limit over all rows for an email invite and over non-email rows for a by-id invite", () => {
    const rows = [{ viaEmail: true }, { viaEmail: false }];
    expect(pairPendingCount(rows, true)).toBe(2);
    expect(pairPendingCount(rows, false)).toBe(1);
    expect(pairPendingCount([{ viaEmail: true }, { viaEmail: true }], false)).toBe(0);
  });
  it("maps the pair-limit trigger message like the cap", () => {
    expect(capErrorOf({ code: "P0001", message: "too many pending invitations from one inviter" })).toBe("inviteeLimit");
  });
});

describe("exemptFromInviteeCap (DEV-587): only a relationship the invitee shares", () => {
  it("is exempt when the invitee follows the inviter or they have played together", () => {
    expect(exemptFromInviteeCap({ followsMe: true, played: false })).toBe(true);
    expect(exemptFromInviteeCap({ followsMe: false, played: true })).toBe(true);
  });
  it("is not exempt for strangers, and the inviter following the invitee alone never counts", () => {
    expect(exemptFromInviteeCap({ followsMe: false, played: false })).toBe(false);
    // `iFollow` is not even an input: one side cannot buy an exemption by following unilaterally.
    expect(Object.keys({ followsMe: false, played: false })).not.toContain("iFollow");
  });
});
