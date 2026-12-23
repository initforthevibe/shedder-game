import { describe, expect, it } from "vitest";
import { countQualifiedInvitees } from "../invites";
import { buildAchievements } from "../evaluate";

const done = { avatarPicked: true, onboarded: true };
const NOW = new Date("2026-11-19T12:00:00Z");
const invite = (n: number) =>
  buildAchievements([], "me", done, NOW, n).achievements.find((a) => a.id === "inviteFriends")!;

describe("countQualifiedInvitees", () => {
  it("needs onboarding and a finished game, once per invitee", () => {
    const invitees = [
      { id: "a", onboardedAt: "2026-11-18T10:00:00Z" },
      { id: "b", onboardedAt: null },
      { id: "c", onboardedAt: "2026-11-18T10:00:00Z" },
      { id: "a", onboardedAt: "2026-11-18T10:00:00Z" },
    ];
    const results = [
      { profileId: "a", finishedAt: "2026-11-18T12:00:00Z" },
      { profileId: "a", finishedAt: "2026-11-18T13:00:00Z" },
      { profileId: "b", finishedAt: "2026-11-18T12:00:00Z" },
      { profileId: null, finishedAt: "2026-11-18T12:00:00Z" },
    ];
    expect(countQualifiedInvitees(invitees, results)).toEqual({ count: 1, reachedAt: null });
  });
  it("gives the time the goal was reached", () => {
    const invitees = [
      { id: "a", onboardedAt: "2026-11-18T10:00:00Z" },
      { id: "c", onboardedAt: "2026-11-19T09:00:00Z" },
    ];
    const results = [
      { profileId: "a", finishedAt: "2026-11-18T12:00:00Z" },
      { profileId: "c", finishedAt: "2026-11-19T08:00:00Z" },
    ];
    expect(countQualifiedInvitees(invitees, results)).toEqual({ count: 2, reachedAt: "2026-11-19T09:00:00Z" });
  });
});

describe("Invite 2 friends achievement", () => {
  it("shows 0/2, 1/2 and earned, capped", () => {
    expect(invite(0)).toMatchObject({ earned: false, progress: { current: 0, target: 2 } });
    expect(invite(1)).toMatchObject({ earned: false, progress: { current: 1, target: 2 } });
    expect(invite(5)).toMatchObject({ earned: true, progress: { current: 2, target: 2 }, count: 1 });
  });
});

describe("inviteFriends earned time (feeds the profile popup's most recent achievements)", () => {
  it("carries the time the goal was reached once earned, and none before", () => {
    const at = "2026-11-10T12:00:00.000Z";
    const earned = buildAchievements([], "me", done, NOW, 2, at).achievements.find((a) => a.id === "inviteFriends")!;
    expect(earned.earned).toBe(true);
    expect(earned.earnedAt).toBe(at);
    const notYet = buildAchievements([], "me", done, NOW, 1, null).achievements.find((a) => a.id === "inviteFriends")!;
    expect(notYet.earned).toBe(false);
    expect(notYet.earnedAt).toBeNull();
  });
});
