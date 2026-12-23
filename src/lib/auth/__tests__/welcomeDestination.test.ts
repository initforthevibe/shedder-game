import { describe, expect, it } from "vitest";
import { finishDestination, isInviteLanding } from "../welcomeDestination";

describe("finishDestination", () => {
  it("sends an invited player to the room, saved or not", () => {
    expect(finishDestination({ next: "/room/abc", startLeague: false, saved: true })).toBe("/room/abc");
    expect(finishDestination({ next: "/room/abc", startLeague: false, saved: false })).toBe("/room/abc");
  });
  it("sends a player who chose Start a league to /leagues/new, saved or not", () => {
    expect(finishDestination({ next: "/play", startLeague: true, saved: true })).toBe("/leagues/new");
    expect(finishDestination({ next: "/play", startLeague: true, saved: false })).toBe("/leagues/new");
  });
  it("lets the room win over Start a league", () => {
    expect(finishDestination({ next: "/room/abc", startLeague: true, saved: true })).toBe("/room/abc");
    expect(finishDestination({ next: "/room/abc", startLeague: true, saved: false })).toBe("/room/abc");
  });
  it("sends a player invited to a league to that league (or its join link), saved or not", () => {
    expect(finishDestination({ next: "/leagues/abc", startLeague: false, saved: true })).toBe("/leagues/abc");
    expect(finishDestination({ next: "/leagues/join?code=abc123abc123", startLeague: false, saved: true }))
      .toBe("/leagues/join?code=abc123abc123");
    expect(finishDestination({ next: "/leagues/join?code=abc123abc123", startLeague: true, saved: false }))
      .toBe("/leagues/join?code=abc123abc123");
  });
  it("shows the done screen only after a successful save", () => {
    expect(finishDestination({ next: "/play", startLeague: false, saved: true })).toBe("/welcome?step=done");
    expect(finishDestination({ next: "/account", startLeague: false, saved: true }))
      .toBe("/welcome?step=done&next=%2Faccount");
  });
  it("never shows the done screen when the save failed", () => {
    expect(finishDestination({ next: "/play", startLeague: false, saved: false })).toBe("/play");
    expect(finishDestination({ next: "/account", startLeague: false, saved: false })).toBe("/account");
  });
});

describe("isInviteLanding", () => {
  it("is a room or a league page, nothing else", () => {
    expect(isInviteLanding("/room/abc")).toBe(true);
    expect(isInviteLanding("/leagues/abc")).toBe(true);
    expect(isInviteLanding("/leagues/join?code=abc123abc123")).toBe(true);
    expect(isInviteLanding("/play")).toBe(false);
    expect(isInviteLanding("/leagues")).toBe(false);
    expect(isInviteLanding("/rooms/x")).toBe(false);
  });
});
