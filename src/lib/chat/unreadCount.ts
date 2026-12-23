import { withoutBlocked } from "@/lib/moderation/rules";

/**
 * Whether a newly received chat message should raise the unread dot: it must not come from a
 * player the viewer blocked. The chat hooks keep only the last messages (50), so the table counts
 * what was RECEIVED with this rule instead of comparing list lengths, which stop changing once
 * the list is full.
 */
export function countsAsUnread(
  message: { senderId: string },
  blocked: ReadonlySet<string>,
  meId: string,
): boolean {
  return withoutBlocked([message], blocked, meId).length > 0;
}
