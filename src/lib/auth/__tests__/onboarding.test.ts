import { describe, expect, it } from "vitest";
import { afterSignInPath, JOINED_PARAM, markJoined, markWelcomed, WELCOMED_PARAM } from "../onboarding";

describe("afterSignInPath", () => {
  it("sends a new player to the welcome steps, keeping their destination", () => {
    expect(afterSignInPath({ onboardedAt: null, lookupFailed: false, next: "/room/abc" }))
      .toBe("/welcome?next=%2Froom%2Fabc");
    expect(afterSignInPath({ onboardedAt: null, lookupFailed: false, next: undefined }))
      .toBe("/welcome");
  });
  it("sends an onboarded player straight to their destination", () => {
    expect(afterSignInPath({ onboardedAt: "2026-11-13T10:00:00Z", lookupFailed: false, next: "/room/abc" }))
      .toBe("/room/abc");
    expect(afterSignInPath({ onboardedAt: "2026-11-13T10:00:00Z", lookupFailed: false, next: null }))
      .toBe("/play");
  });
  it("treats a failed lookup as onboarded", () => {
    expect(afterSignInPath({ onboardedAt: undefined, lookupFailed: true, next: "/room/abc" }))
      .toBe("/room/abc");
  });
  it("never forwards an unsafe destination", () => {
    expect(afterSignInPath({ onboardedAt: "x", lookupFailed: false, next: "//evil.com" })).toBe("/play");
    expect(afterSignInPath({ onboardedAt: null, lookupFailed: false, next: "//evil.com" })).toBe("/welcome");
  });
});

describe("markJoined", () => {
  it("adds the marker to the welcome path only", () => {
    expect(JOINED_PARAM).toBe("joined");
    expect(markJoined("/welcome")).toBe("/welcome?joined=1");
    expect(markJoined("/welcome?next=%2Froom%2Fabc")).toBe("/welcome?next=%2Froom%2Fabc&joined=1");
  });
  it("leaves every other destination untouched", () => {
    expect(markJoined("/play")).toBe("/play");
    expect(markJoined("/room/abc")).toBe("/room/abc");
    expect(markJoined("/welcomeish")).toBe("/welcomeish");
  });
});

describe("markWelcomed", () => {
  it("adds the finished marker to any destination", () => {
    expect(WELCOMED_PARAM).toBe("welcomed");
    expect(markWelcomed("/play")).toBe("/play?welcomed=1");
    expect(markWelcomed("/room/abc")).toBe("/room/abc?welcomed=1");
    expect(markWelcomed("/welcome?step=done&next=%2Fx")).toBe("/welcome?step=done&next=%2Fx&welcomed=1");
    expect(markWelcomed("/leagues/new")).toBe("/leagues/new?welcomed=1");
  });
  it("puts the marker before a hash", () => {
    expect(markWelcomed("/play#top")).toBe("/play?welcomed=1#top");
  });
});
