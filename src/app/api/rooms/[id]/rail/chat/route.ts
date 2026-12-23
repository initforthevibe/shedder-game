import { NextResponse } from "next/server";
import { isValidEmote } from "@/lib/chat/emotes";
import { shownAvatar } from "@/lib/avatars";
import { REJECTED_MESSAGE, filterChatText } from "@/lib/chat/filter";
import { requireUser, jsonError, broadcast, createServiceClient, rateLimit } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { railChatTopic } from "@/lib/realtime/topics";
import { RAIL_CHAT_PER_10S } from "@/lib/rail/limits";
import { RAIL_OUTSIDER_CHAT_PER_10S } from "@/lib/leagues/limits";
import {
  OUTSIDER_CHAT_GATE_BODY,
  OUTSIDER_CHAT_LIMIT_BODY,
  outsiderMayChat,
  railChatPayload,
} from "@/lib/leagues/railChatGate";
import { isMember } from "@/lib/game/leagues";
import { isSeated, railAccess, railNotFound } from "@/lib/rail/data";

/**
 * Rail chat relay (spec 2.5): text and emotes between the league members watching a game and, if
 * they turned the Rail tab on, the players at the table. Broadcast on `room:<id>:railchat` only; the
 * players' own `room:<id>:chat` is never touched, so spectators can never read what players say
 * about their hands. Nothing is stored. The sender (id, name, picture) is set by the server, never
 * taken from the body, and `side` says whether the sender sits at the table or is on the rail.
 *
 * Allowed: a league member who is not seated at a railable room (the same rule as the rail itself,
 * `rail_access`), or a seated player of that room. Everything else is the uniform 404 (the same body
 * as the rail routes). An OUTSIDER of a confirmed Public league (not a member, not seated) may also
 * chat, marked `guest: true` in the payload (set from membership on the server, never from the body),
 * but only with an onboarded account at least 24 hours old: otherwise 403 with a fixed body
 * `{ code: "chat_gate" }`; over 4 messages per 10 s is 429 with a fixed body. Text goes through `filterChatText` (links, addresses and phone numbers are
 * refused with a fixed message, slurs masked); blocks are applied on the receiving device.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`rail-chat:${user.id}`, RAIL_CHAT_PER_10S, 10))) {
    return jsonError(429, "slow down: too many messages");
  }

  const { id: roomId } = await params;
  const topic = railChatTopic(roomId);
  if (!topic) return railNotFound();

  const db = createServiceClient();
  if (!(await railAccess(db, roomId, user.id, true))) return railNotFound();
  const seated = await isSeated(db, roomId, user.id);
  if (seated === null) return jsonError(500, "could not send");

  // Guest = a rail_access-approved caller who is neither seated nor a member of the room's league.
  let guest = false;
  if (!seated) {
    const { data: room } = await db.from("rooms").select("league_id").eq("id", roomId).maybeSingle();
    const leagueId = (room as { league_id?: string | null } | null)?.league_id;
    if (!leagueId) return railNotFound();
    guest = !(await isMember(db, leagueId, user.id));
  }
  if (guest) {
    const { data: me } = await db.from("profiles").select("onboarded_at, created_at").eq("id", user.id).maybeSingle();
    if (!outsiderMayChat(me as { onboarded_at: string | null; created_at: string } | null, new Date())) {
      return NextResponse.json(OUTSIDER_CHAT_GATE_BODY, { status: 403 });
    }
    if (!(await rateLimit(`rail-chat-guest:${user.id}`, RAIL_OUTSIDER_CHAT_PER_10S, 10))) {
      return NextResponse.json(OUTSIDER_CHAT_LIMIT_BODY, { status: 429 });
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "invalid JSON");
  }
  const { id, kind, text, emote, variant } = (body ?? {}) as Record<string, unknown>;
  if (typeof id !== "string" || !id || id.length > 64) return jsonError(422, "id is required");
  if (kind !== "text" && kind !== "emote") return jsonError(422, "bad kind");

  let cleanText: string | undefined;
  if (kind === "text") {
    if (typeof text !== "string" || !text.trim()) return jsonError(422, "empty text");
    const filtered = filterChatText(text.slice(0, 200));
    if (filtered.kind === "rejected") return jsonError(422, REJECTED_MESSAGE);
    if (!filtered.text) return jsonError(422, "empty text");
    cleanText = filtered.text;
  } else if (!isValidEmote(emote, variant)) {
    return jsonError(422, "bad emote");
  }

  const { data: profile } = await db
    .from("profiles")
    .select("display_name, avatar, avatar_upload_status, avatar_upload_token")
    .eq("id", user.id)
    .single();

  const payload = railChatPayload({
    id,
    senderId: user.id,
    name: profile?.display_name ?? "Player",
    avatar: (profile && shownAvatar({ id: user.id, ...profile })) ?? "♠",
    kind,
    text: cleanText,
    emote: kind === "emote" ? emote : undefined,
    variant: kind === "emote" ? variant : undefined,
    side: seated ? "table" : "rail",
    guest,
    at: Date.now(),
  });

  await broadcast(topic, "chat", payload);
  return NextResponse.json({ ok: true });
}
