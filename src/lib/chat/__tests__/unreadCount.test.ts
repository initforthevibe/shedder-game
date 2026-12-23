import { describe, expect, it } from "vitest";
import { countsAsUnread } from "../unreadCount";

describe("countsAsUnread", () => {
  it("counts a running total past the 50-message list cap", () => {
    const blocked = new Set<string>();
    let received = 0;
    let seen = 0;
    for (let i = 0; i < 60; i++) {
      if (countsAsUnread({ senderId: "p" + (i % 3) }, blocked, "me")) received++;
      if (i === 49) seen = received; // the chat was open at message 50
    }
    expect(received).toBe(60);
    expect(received > seen).toBe(true); // 10 unread, even though the visible list is capped at 50
  });

  it("does not count messages from blocked players, but counts your own", () => {
    const blocked = new Set(["bad"]);
    expect(countsAsUnread({ senderId: "bad" }, blocked, "me")).toBe(false);
    expect(countsAsUnread({ senderId: "ok" }, blocked, "me")).toBe(true);
    expect(countsAsUnread({ senderId: "me" }, new Set(["me"]), "me")).toBe(true);
  });
});
