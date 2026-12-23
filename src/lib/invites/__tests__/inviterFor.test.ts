import { describe, expect, it } from "vitest";
import { INVITE_WINDOW_MS, inviterFor } from "../inviterFor";

const NOW = new Date("2026-11-19T12:00:00Z");
const base = {
  inviteeId: "me",
  hostId: "host",
  inviteeCreatedAt: "2026-11-19T10:00:00Z",
  existingInviter: null,
  now: NOW,
};

describe("inviterFor", () => {
  it("credits the host of a fresh account", () => {
    expect(inviterFor(base)).toBe("host");
  });
  it("never credits yourself or an unknown host", () => {
    expect(inviterFor({ ...base, hostId: "me" })).toBeNull();
    expect(inviterFor({ ...base, hostId: null })).toBeNull();
  });
  it("keeps the first inviter", () => {
    expect(inviterFor({ ...base, existingInviter: "other" })).toBeNull();
  });
  it("ignores accounts older than 48 hours, and bad or future dates", () => {
    const edge = new Date(NOW.getTime() - INVITE_WINDOW_MS).toISOString();
    expect(inviterFor({ ...base, inviteeCreatedAt: edge })).toBe("host");
    const old = new Date(NOW.getTime() - INVITE_WINDOW_MS - 1000).toISOString();
    expect(inviterFor({ ...base, inviteeCreatedAt: old })).toBeNull();
    expect(inviterFor({ ...base, inviteeCreatedAt: "nope" })).toBeNull();
    expect(inviterFor({ ...base, inviteeCreatedAt: "2026-11-20T00:00:00Z" })).toBeNull();
  });
});
