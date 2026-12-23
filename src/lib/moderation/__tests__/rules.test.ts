import { describe, expect, it } from "vitest";
import {
  MAX_BLOCKS,
  MAX_NOTE,
  blockCapReached,
  blockRelation,
  excludeBlocked,
  isDuplicateReport,
  maySeeToBlock,
  parseReportInput,
  reportDedupeKey,
  withoutBlocked,
} from "../rules";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const ROOM = "33333333-3333-4333-8333-333333333333";

describe("parseReportInput", () => {
  it("parses a player report and defaults the kind", () => {
    expect(parseReportInput({ reportedId: B, reason: "spam" })).toEqual({
      reportedId: B,
      kind: "player",
      reason: "spam",
      note: null,
      roomId: null,
      messageText: null,
    });
  });
  it("keeps room and message only for a chat report, strips control characters and cuts the note", () => {
    const r = parseReportInput({
      reportedId: B,
      kind: "chat",
      reason: "hate",
      note: "x".repeat(400) + "\u0007",
      roomId: ROOM,
      messageText: " hi\u0000 ",
    });
    expect(r?.note?.length).toBe(MAX_NOTE);
    expect(r?.roomId).toBe(ROOM);
    expect(r?.messageText).toBe("hi");
    expect(parseReportInput({ reportedId: B, kind: "player", reason: "hate", roomId: ROOM, messageText: "x" })).toMatchObject({
      roomId: null,
      messageText: null,
    });
  });
  it("rejects a bad id, reason or kind", () => {
    expect(parseReportInput({ reportedId: "nope", reason: "spam" })).toBeNull();
    expect(parseReportInput({ reportedId: B, reason: "mean" })).toBeNull();
    expect(parseReportInput({ reportedId: B, reason: "spam", kind: "other" })).toBeNull();
    expect(parseReportInput(null)).toBeNull();
    expect(parseReportInput("x")).toBeNull();
  });
});

describe("report dedupe", () => {
  const now = new Date("2026-11-19T12:00:00Z");
  const row = (reason: string, hoursAgo: number, reportedId = B) => ({
    reporterId: A,
    reportedId,
    reason,
    createdAt: new Date(now.getTime() - hoursAgo * 3600_000).toISOString(),
  });
  it("keys on reporter, target and reason", () => {
    expect(reportDedupeKey(A, B, "spam")).not.toBe(reportDedupeKey(A, B, "hate"));
    expect(reportDedupeKey(A, B, "spam")).toBe(reportDedupeKey(A, B, "spam"));
  });
  it("is a duplicate only within 24 hours and for the same reason and target", () => {
    const next = { reporterId: A, reportedId: B, reason: "spam" };
    expect(isDuplicateReport([row("spam", 3)], next, now)).toBe(true);
    expect(isDuplicateReport([row("spam", 23.9)], next, now)).toBe(true);
    expect(isDuplicateReport([row("spam", 25)], next, now)).toBe(false);
    expect(isDuplicateReport([row("hate", 1)], next, now)).toBe(false);
    expect(isDuplicateReport([row("spam", 1, ROOM)], next, now)).toBe(false);
    expect(isDuplicateReport([], next, now)).toBe(false);
  });
});

describe("block rules", () => {
  it("caps at 200", () => {
    expect(MAX_BLOCKS).toBe(200);
    expect(blockCapReached(199)).toBe(false);
    expect(blockCapReached(200)).toBe(true);
  });
  it("reads both directions", () => {
    const rows = [{ blocker_id: B, blocked_id: A }];
    expect(blockRelation(rows, A, B)).toEqual({ iBlocked: false, blockedMe: true });
    expect(blockRelation(rows, B, A)).toEqual({ iBlocked: true, blockedMe: false });
    expect(blockRelation([], A, B)).toEqual({ iBlocked: false, blockedMe: false });
  });
  it("lets you block only a player you can see, never yourself", () => {
    expect(maySeeToBlock(A, B, { iFollow: false, followsMe: false, played: false })).toBe(false);
    expect(maySeeToBlock(A, B, { iFollow: false, followsMe: false, played: true })).toBe(true);
    expect(maySeeToBlock(A, B, { iFollow: true, followsMe: false, played: false })).toBe(true);
    expect(maySeeToBlock(A, A, { iFollow: true, followsMe: true, played: true })).toBe(false);
  });
});

describe("block effects on feeds", () => {
  const msgs = [
    { id: "1", senderId: A },
    { id: "2", senderId: B },
    { id: "3", senderId: B },
    { id: "4", senderId: ROOM },
  ];
  it("hides messages and emotes from blocked senders and keeps everyone else", () => {
    expect(withoutBlocked(msgs, new Set([B])).map((m) => m.id)).toEqual(["1", "4"]);
  });
  it("returns the same array when nothing is blocked", () => {
    expect(withoutBlocked(msgs, new Set())).toBe(msgs);
  });
  it("never hides your own messages", () => {
    expect(withoutBlocked(msgs, new Set([A, B]), A).map((m) => m.id)).toEqual(["1", "4"]);
  });
  it("leaves blocked players out of suggestions", () => {
    expect(excludeBlocked([{ id: A }, { id: B }], new Set([B]))).toEqual([{ id: A }]);
  });
});
