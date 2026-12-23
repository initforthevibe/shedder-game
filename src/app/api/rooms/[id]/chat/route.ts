import { NextResponse } from "next/server";
import { isValidEmote } from "@/lib/chat/emotes";
import { shownAvatar } from "@/lib/avatars";
import { REJECTED_MESSAGE, filterChatText } from "@/lib/chat/filter";
import { requireUser, jsonError, broadcast, createServiceClient, rateLimit } from "@/lib/game/api";

/**
 * Ephemeral chat relay: validate the sender is in the room, then broadcast the
 * message on `room:<id>:chat`. Nothing is persisted. The sender identity is set
 * server-side (from the authed user + profile) so it can't be spoofed and so the
 * over-seat emote maps to the right seat. Kinds: text and emote (chat GIFs were removed
 * 2026-11-15).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  // Server backstop for the client-side 1.5s gap: 20 messages / 10s per user.
  if (!(await rateLimit(`chat:${user.id}`, 20, 10))) {
    return jsonError(429, "slow down — too many messages");
  }

  const { id: roomId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "invalid JSON");
  }

  const { id, kind, text, emote, variant } = (body ?? {}) as Record<string, unknown>;
  if (typeof id !== "string" || !id) return jsonError(422, "id is required");
  if (kind !== "text" && kind !== "emote") return jsonError(422, "bad kind");

  let cleanText: string | undefined;
  if (kind === "text") {
    if (typeof text !== "string" || !text.trim()) return jsonError(422, "empty text");
    // The content filter (DEV-592): the server is the authority. Links, addresses and phone numbers
    // are refused with a fixed message; slurs are masked.
    const filtered = filterChatText(text.slice(0, 200));
    if (filtered.kind === "rejected") return jsonError(422, REJECTED_MESSAGE);
    if (!filtered.text) return jsonError(422, "empty text");
    cleanText = filtered.text;
  } else if (!isValidEmote(emote, variant)) {
    return jsonError(422, "bad emote");
  }

  const db = createServiceClient();

  // Membership gate
  const { data: member } = await db
    .from("room_players")
    .select("profile_id")
    .eq("room_id", roomId)
    .eq("profile_id", user.id)
    .maybeSingle();
  if (!member) return jsonError(403, "not in this room");

  // Server-authoritative sender identity
  const { data: profile } = await db
    .from("profiles")
    .select("display_name, avatar, avatar_upload_status, avatar_upload_token")
    .eq("id", user.id)
    .single();

  const payload = {
    id,
    senderId: user.id,
    name: profile?.display_name ?? "Player",
    avatar: (profile && shownAvatar({ id: user.id, ...profile })) ?? "♠",
    kind,
    text: cleanText,
    emote: kind === "emote" ? emote : undefined,
    variant: kind === "emote" ? variant : undefined,
    at: Date.now(),
  };

  await broadcast(`room:${roomId}:chat`, "chat", payload);
  return NextResponse.json({ ok: true });
}
