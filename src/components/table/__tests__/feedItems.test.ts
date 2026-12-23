import { expect, test } from "vitest";
import type { ChatMessage } from "@/lib/chat/useRoomChat";
import { mergeFeed } from "../chat/feedItems";

const msg = (id: string, senderId: string, at: number): ChatMessage => ({
  id,
  senderId,
  name: senderId,
  avatar: "ace",
  kind: "text",
  text: id,
  at,
});
const line = (id: number, at: number) => ({ id, text: `l${id}`, at });

test("empty", () => expect(mergeFeed([], [])).toEqual([]));

test("merges chronologically", () => {
  const out = mergeFeed([msg("a", "u1", 10), msg("b", "u1", 30)], [line(1, 20), line(2, 5)]);
  expect(out.map((i) => i.key)).toEqual(["l:2", "c:a", "l:1", "c:b"]);
});

test("chat comes before log on a tie", () => {
  const out = mergeFeed([msg("a", "u1", 10)], [line(1, 10)]);
  expect(out.map((i) => i.key)).toEqual(["c:a", "l:1"]);
});

test("groups consecutive messages from one sender", () => {
  const out = mergeFeed([msg("a", "u1", 1), msg("b", "u1", 2), msg("c", "u2", 3), msg("d", "u1", 4)], []);
  expect(out.map((i) => (i.kind === "chat" ? i.grouped : null))).toEqual([false, true, false, false]);
});

test("a log line breaks a group", () => {
  const out = mergeFeed([msg("a", "u1", 1), msg("b", "u1", 3)], [line(1, 2)]);
  expect(out.map((i) => (i.kind === "chat" ? i.grouped : null))).toEqual([false, null, false]);
});
