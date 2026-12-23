// Pure rules for report and block (DEV-592). No Supabase, no React. The server-only tables are in
// migration 0032; a test keeps these numbers equal to it.

export const MAX_BLOCKS = 200;
export const MAX_NOTE = 280;
export const MAX_MESSAGE_TEXT = 500;
export const REPORTS_PER_HOUR = 10;
export const DEDUPE_HOURS = 24;

export const REPORT_REASONS = ["spam", "harassment", "hate", "name_or_picture", "cheating", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportKind = "player" | "chat";
export type ReportStatus = "open" | "handled" | "dismissed";

export const REASON_LABELS: Record<ReportReason, string> = {
  spam: "Spam",
  harassment: "Harassment",
  hate: "Hate or abuse",
  name_or_picture: "Inappropriate name or picture",
  cheating: "Cheating",
  other: "Other",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

export function isReason(v: unknown): v is ReportReason {
  return typeof v === "string" && (REPORT_REASONS as readonly string[]).includes(v);
}

/** Strips control characters, trims, and cuts to `max`. */
export function cleanText(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  return v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max);
}

export interface ReportInput {
  reportedId: string;
  kind: ReportKind;
  reason: ReportReason;
  note: string | null;
  roomId: string | null;
  messageText: string | null;
}

/** The request body as a report, or null when it is malformed. */
export function parseReportInput(body: unknown): ReportInput | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (!isUuid(b.reportedId) || !isReason(b.reason)) return null;
  if (b.kind !== undefined && b.kind !== "player" && b.kind !== "chat") return null;
  const kind: ReportKind = b.kind === "chat" ? "chat" : "player";
  const note = cleanText(b.note, MAX_NOTE) || null;
  const roomId = kind === "chat" && isUuid(b.roomId) ? b.roomId : null;
  const messageText = kind === "chat" ? cleanText(b.messageText, MAX_MESSAGE_TEXT) || null : null;
  return { reportedId: b.reportedId, kind, reason: b.reason, note, roomId, messageText };
}

/** The identity of a report for the 24 hour dedupe: one per reporter, target and reason. */
export function reportDedupeKey(reporterId: string, reportedId: string, reason: string): string {
  return `${reporterId}:${reportedId}:${reason}`;
}

/** True when an earlier report with the same key is recent enough that a new one is a duplicate. */
export function isDuplicateReport(
  existing: { reporterId: string; reportedId: string; reason: string; createdAt: string }[],
  next: { reporterId: string; reportedId: string; reason: string },
  now: Date,
): boolean {
  const key = reportDedupeKey(next.reporterId, next.reportedId, next.reason);
  const cutoff = now.getTime() - DEDUPE_HOURS * 3600_000;
  return existing.some((r) => reportDedupeKey(r.reporterId, r.reportedId, r.reason) === key && Date.parse(r.createdAt) >= cutoff);
}

export function blockCapReached(currentBlocks: number): boolean {
  return currentBlocks >= MAX_BLOCKS;
}

/** The two block directions between a viewer and a target, from the rows between them. */
export function blockRelation(
  rows: { blocker_id: string; blocked_id: string }[],
  viewerId: string,
  targetId: string,
): { iBlocked: boolean; blockedMe: boolean } {
  return {
    iBlocked: rows.some((r) => r.blocker_id === viewerId && r.blocked_id === targetId),
    blockedMe: rows.some((r) => r.blocker_id === targetId && r.blocked_id === viewerId),
  };
}

/** Who may be blocked: a player you can see (a shared game or room, or a follow either way). */
export function maySeeToBlock(
  viewerId: string,
  targetId: string,
  rel: { iFollow: boolean; followsMe: boolean; played: boolean },
): boolean {
  return viewerId !== targetId && (rel.iFollow || rel.followsMe || rel.played);
}

/**
 * Two players who took part in the same ROOM's chat without both being seated: the league rail chat
 * (spec 2.5). A spectator and the player they reported are never both seated, but both are members of
 * the room's league (the rail only exists for league members). Whether a report keeps its room and the
 * message text is the only thing this decides; the answer to the reporter never depends on it.
 */
export function sharedRailRoom(leagueMemberIds: readonly string[], reporterId: string, reportedId: string): boolean {
  return reporterId !== reportedId && leagueMemberIds.includes(reporterId) && leagueMemberIds.includes(reportedId);
}

/** Chat messages from blocked players removed. Own messages always stay. */
export function withoutBlocked<T extends { senderId: string }>(items: T[], blocked: ReadonlySet<string>, meId?: string): T[] {
  if (blocked.size === 0) return items;
  return items.filter((m) => m.senderId === meId || !blocked.has(m.senderId));
}

/** Candidates (suggestions, invitable players) without the players the viewer blocked. */
export function excludeBlocked<T extends { id: string }>(items: T[], blocked: ReadonlySet<string>): T[] {
  return blocked.size === 0 ? items : items.filter((i) => !blocked.has(i.id));
}
