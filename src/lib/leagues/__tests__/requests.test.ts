import { describe, expect, it } from "vitest";
import { REQUEST_COOLDOWN_DAYS, REQUEST_EXPIRY_DAYS } from "../limits";
import {
  cooldownEnds,
  isExpired,
  nextRequestState,
  requestCapErrorOf,
  requestStateOf,
  submitDecision,
  type RequestRow,
} from "../requests";
import { endedRailMessages, parseSettingsPatch, planSettings } from "../settings";
import { OUTSIDER_CHAT_GATE_BODY, outsiderMayChat, railChatPayload } from "../railChatGate";

const DAY = 86_400_000;
const NOW = new Date("2026-11-20T12:00:00Z");
const ago = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString();
const row = (status: RequestRow["status"], createdDaysAgo: number, decidedDaysAgo: number | null = null): RequestRow => ({
  id: "r1", status, created_at: ago(createdDaysAgo), decided_at: decidedDaysAgo === null ? null : ago(decidedDaysAgo),
});

describe("request state", () => {
  it("a fresh pending request is pending, an expired one is none", () => {
    expect(requestStateOf(row("pending", 1), NOW).kind).toBe("pending");
    expect(requestStateOf(row("pending", REQUEST_EXPIRY_DAYS + 1), NOW).kind).toBe("none");
    expect(isExpired(ago(REQUEST_EXPIRY_DAYS), NOW)).toBe(true);
    expect(isExpired("garbage", NOW)).toBe(true);
  });
  it("a declined request cools down for 14 days", () => {
    const inside = requestStateOf(row("declined", 20, REQUEST_COOLDOWN_DAYS - 1), NOW);
    expect(inside.kind).toBe("declined");
    expect(requestStateOf(row("declined", 30, REQUEST_COOLDOWN_DAYS), NOW).kind).toBe("none");
    expect(cooldownEnds({ created_at: ago(5), decided_at: ago(1) })).toBe(new Date(NOW.getTime() - DAY + REQUEST_COOLDOWN_DAYS * DAY).toISOString());
  });
  it("withdrawn, closed, accepted and no row show nothing", () => {
    for (const s of ["withdrawn", "closed", "accepted"] as const) expect(requestStateOf(row(s, 1), NOW).kind).toBe("none");
    expect(requestStateOf(null, NOW).kind).toBe("none");
  });
  it("submitDecision: insert, revive, already pending, cooldown", () => {
    expect(submitDecision(null, NOW)).toBe("insert");
    expect(submitDecision(row("pending", 1), NOW)).toBe("already_pending");
    expect(submitDecision(row("pending", 40), NOW)).toBe("revive");
    expect(submitDecision(row("declined", 9, 2), NOW)).toBe("cooldown");
    expect(submitDecision(row("declined", 40, 30), NOW)).toBe("revive");
    expect(submitDecision(row("withdrawn", 3, 3), NOW)).toBe("revive");
    expect(submitDecision(row("closed", 3, 3), NOW)).toBe("revive");
    expect(submitDecision(row("accepted", 3, 3), NOW)).toBe("revive");
  });
  it("nextRequestState", () => {
    expect(nextRequestState("pending", "accept")).toBe("accepted");
    expect(nextRequestState("pending", "decline")).toBe("declined");
    expect(nextRequestState("pending", "withdraw")).toBe("withdrawn");
    expect(nextRequestState("pending", "close")).toBe("closed");
    expect(nextRequestState("declined", "accept")).toBeNull();
    expect(nextRequestState("accepted", "decline")).toBeNull();
    expect(nextRequestState("pending", "request")).toBeNull();
    expect(nextRequestState("withdrawn", "request")).toBe("pending");
  });
  it("maps the trigger errors", () => {
    expect(requestCapErrorOf({ code: "P0001", message: "league request queue is full" })).toBe("requestLimit");
    expect(requestCapErrorOf({ code: "P0001", message: "too many pending join requests" })).toBe("tooManyRequests");
    expect(requestCapErrorOf({ code: "23505", message: "league request queue is full" })).toBeNull();
    expect(requestCapErrorOf(null)).toBeNull();
  });
});

describe("settings patch", () => {
  it("parses only known fields and values", () => {
    expect(parseSettingsPatch({ visibility: "request" })).toEqual({ ok: true, patch: { visibility: "request" } });
    expect(parseSettingsPatch({ visibility: "public", confirm: "public" })).toMatchObject({ ok: true });
    expect(parseSettingsPatch({ railPublic: true })).toMatchObject({ ok: true });
    for (const bad of [null, [], {}, { visibility: "private" }, { visibility: "public", confirm: "yes" }, { railPublic: "true" }]) {
      expect(parseSettingsPatch(bad)).toEqual({ ok: false });
    }
  });
  it("going Public and leaving Public ask for the right confirmation", () => {
    expect(planSettings("invite_only", false, { visibility: "public" })).toMatchObject({ kind: "confirm_required", confirm: "public" });
    expect(planSettings("invite_only", false, { visibility: "public", confirm: "downgrade" })).toMatchObject({ kind: "confirm_required" });
    expect(planSettings("invite_only", false, { visibility: "public", confirm: "public" })).toMatchObject({ kind: "apply", to: "public", transition: "to_public" });
    expect(planSettings("public", true, { visibility: "request" })).toMatchObject({ kind: "confirm_required", confirm: "downgrade" });
    expect(planSettings("public", true, { visibility: "request", confirm: "downgrade" })).toMatchObject({ kind: "apply", transition: "from_public" });
  });
  it("a switch between the private levels needs no confirmation", () => {
    expect(planSettings("invite_only", false, { visibility: "request" })).toMatchObject({ kind: "apply", to: "request", transition: "private_switch" });
    expect(planSettings("request", false, { visibility: "invite_only" })).toMatchObject({ kind: "apply", transition: "private_switch" });
  });
  it("the rail switch only means something on a Public league", () => {
    expect(planSettings("public", false, { railPublic: true })).toEqual({ kind: "apply", to: "public", railPublic: true, transition: "none" });
    expect(planSettings("public", true, { railPublic: false })).toMatchObject({ kind: "apply", railPublic: false });
    expect(planSettings("public", true, { railPublic: true })).toEqual({ kind: "noop" });
    expect(planSettings("request", false, { railPublic: true })).toEqual({ kind: "noop" });
    expect(planSettings("request", false, { visibility: "request" })).toEqual({ kind: "noop" });
  });
  it("ended messages go to the private rail topic of each room, nothing else", () => {
    const room = "22220000-0000-4000-8000-000000000005";
    expect(endedRailMessages([room, "nope"])).toEqual([
      { topic: `room:${room}:rail`, event: "ended", payload: { ended: true, scope: "outsiders" }, private: true },
    ]);
  });
});

describe("outsider rail chat", () => {
  const profile = (onboarded: boolean, hoursOld: number) => ({
    onboarded_at: onboarded ? "2026-11-01T00:00:00Z" : null,
    created_at: new Date(NOW.getTime() - hoursOld * 3_600_000).toISOString(),
  });
  it("needs an onboarded account at least 24 hours old", () => {
    expect(outsiderMayChat(profile(true, 25), NOW)).toBe(true);
    expect(outsiderMayChat(profile(true, 24), NOW)).toBe(true);
    expect(outsiderMayChat(profile(true, 23), NOW)).toBe(false);
    expect(outsiderMayChat(profile(false, 500), NOW)).toBe(false);
    expect(outsiderMayChat(null, NOW)).toBe(false);
    expect(outsiderMayChat({ onboarded_at: "x", created_at: "garbage" }, NOW)).toBe(false);
  });
  it("marks guest only when the server says so", () => {
    const base = { id: "m", senderId: "u", name: "N", avatar: "a", kind: "text" as const, text: "hi", side: "rail" as const, at: 1 };
    expect(railChatPayload({ ...base, guest: true }).guest).toBe(true);
    expect("guest" in railChatPayload({ ...base, guest: false })).toBe(false);
  });
  it("the gate body is fixed", () => {
    expect(OUTSIDER_CHAT_GATE_BODY).toEqual({ error: "not available yet", code: "chat_gate" });
  });
});
