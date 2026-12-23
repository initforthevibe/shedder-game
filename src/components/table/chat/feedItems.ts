import type { ChatMessage } from "@/lib/chat/useRoomChat";

export interface FeedLogLine {
  id: number;
  text: string;
  accent?: string;
  at: number;
}

export type FeedItem =
  | { kind: "chat"; at: number; key: string; msg: ChatMessage; /** Same sender as the item just above: no avatar or name. */ grouped: boolean }
  | { kind: "log"; at: number; key: string; text: string; accent?: string };

/**
 * Chat messages and play-log lines merged chronologically (stable sort on `at`, chat before log on a tie). A chat message directly after another
 * message from the same sender is `grouped`; a log line breaks the group.
 */
export function mergeFeed(messages: ChatMessage[], log: FeedLogLine[]): FeedItem[] {
  const raw = [
    ...messages.map((m) => ({ kind: "chat" as const, at: m.at, key: `c:${m.id}`, msg: m })),
    ...log.map((l) => ({ kind: "log" as const, at: l.at, key: `l:${l.id}`, text: l.text, accent: l.accent })),
  ].sort((a, b) => a.at - b.at);

  let prevSender: string | null = null;
  return raw.map((it): FeedItem => {
    if (it.kind === "log") {
      prevSender = null;
      return it;
    }
    const grouped = prevSender === it.msg.senderId;
    prevSender = it.msg.senderId;
    return { ...it, grouped };
  });
}
