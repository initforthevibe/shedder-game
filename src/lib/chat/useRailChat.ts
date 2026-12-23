"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/analytics/track";
import { subscribeRailChat } from "@/lib/realtime/roomChannel";
import { RAIL_CHAT_KEEP, RAIL_REACTION_MS } from "@/lib/rail/limits";
import { RAIL_CHAT_NOTICE, RAIL_CHAT_NOTICE_MS, railChatFailureKind, type RailChatFailureKind } from "@/lib/game/railErrors";
import { addRailReaction, expireRailReactions, type RailReaction } from "@/lib/rail/reactions";
import { useBlockedIds } from "@/lib/moderation/blockStore";
import { withoutBlocked } from "@/lib/moderation/rules";
import { emoteUrl, pickVariant, type EmoteKey } from "./emotes";
import { countsAsUnread } from "./unreadCount";
import { filterChatText } from "./filter";
import { appendRailChat, parseRailChat, railBadge, type RailChatMessage, type RailSide } from "./railChat";
import type { ChatMe, SendResult } from "./chatTypes";

const MIN_SEND_GAP_MS = 1500;
const MAX_TEXT_LEN = 200;

function uid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
}

/**
 * The rail chat (spec 2.5): a thin sibling of the room chat hook over the same pure helpers, on the
 * separate private topic `room:<room>:railchat` and sent through `POST /api/rooms/[id]/rail/chat`.
 * Ephemeral (the last 50 in state, nothing stored), blocks applied on this device, text cleaned on
 * display. Emotes do NOT pop over a seat: they go to `reactions`, the rail reaction strip (the last
 * three, each for `RAIL_REACTION_MS`). Inert with an empty `roomId`, so a hook that is switched off
 * subscribes to nothing and makes no request.
 *
 * `roomId` is the ROOM id: a spectator learns it from the member-gated `GET /api/games/[id]/rail`;
 * a player already has it. `side` is what the optimistic echo of your own message says you are.
 */
export function useRailChat(roomId: string, me: ChatMe, side: RailSide, guest = false) {
  const [messages, setMessages] = useState<RailChatMessage[]>([]);
  const [reactions, setReactions] = useState<RailReaction[]>([]);
  const [ready, setReady] = useState(false);
  // Messages received (not capped, blocked senders left out), for the unread dot (the table chat counts the same way).
  const [received, setReceived] = useState(0);
  // The last refusal of a send (fixed copy, see `railErrors.ts`); a rate limit clears by itself.
  const [failure, setFailure] = useState<RailChatFailureKind | null>(null);
  const gatedRef = useRef(false);

  useEffect(() => {
    if (failure !== "rateLimited") return;
    const id = setTimeout(() => setFailure(null), RAIL_CHAT_NOTICE_MS);
    return () => clearTimeout(id);
  }, [failure]);

  const lastSendRef = useRef(0);
  const lastEmoteRef = useRef(0);
  const meRef = useRef(me);
  const blocked = useBlockedIds(!!roomId);
  const blockedRef = useRef(blocked);
  useEffect(() => {
    meRef.current = me;
    blockedRef.current = blocked;
  });

  const pushReaction = useCallback((m: RailChatMessage) => {
    if (m.kind !== "emote" || !m.emote) return;
    if (blockedRef.current.has(m.senderId)) return;
    const reaction: RailReaction = {
      id: m.id,
      senderId: m.senderId,
      avatar: m.avatar,
      url: emoteUrl(m.emote, m.variant ?? 0),
      at: Date.now(),
    };
    setReactions((prev) => addRailReaction(expireRailReactions(prev, reaction.at), reaction));
  }, []);

  // Each reaction leaves the strip by itself.
  useEffect(() => {
    if (reactions.length === 0) return;
    const oldest = Math.min(...reactions.map((r) => r.at));
    const id = setTimeout(
      () => setReactions((prev) => expireRailReactions(prev, Date.now())),
      Math.max(50, oldest + RAIL_REACTION_MS - Date.now()),
    );
    return () => clearTimeout(id);
  }, [reactions]);

  const append = useCallback((m: RailChatMessage) => {
    setMessages((prev) => appendRailChat(prev, m, RAIL_CHAT_KEEP) ?? prev);
  }, []);

  const seenRef = useRef<Set<string>>(new Set());
  const accept = useCallback(
    (m: RailChatMessage) => {
      if (seenRef.current.has(m.id)) return;
      seenRef.current.add(m.id);
      if (countsAsUnread(m, blockedRef.current, meRef.current.id)) setReceived((c) => c + 1);
      append(m);
      pushReaction(m);
    },
    [append, pushReaction],
  );

  useEffect(() => {
    if (!roomId) return; // switched off, or the room is not known yet
    const unsubscribe = subscribeRailChat(roomId, {
      onChat: (raw) => {
        const m = parseRailChat(raw);
        if (m) accept(m);
      },
      onStatus: (status) => setReady(status === "SUBSCRIBED"),
    });
    return () => unsubscribe?.();
  }, [roomId, accept]);

  const emit = useCallback(
    (msg: RailChatMessage) => {
      if (!roomId) return;
      // A chat gate that already said no does not change within a sitting: do not ask again.
      if (gatedRef.current) {
        setFailure("gated");
        return;
      }
      accept(msg); // optimistic; the server echo is de-duplicated by id
      void fetch(`/api/rooms/${roomId}/rail/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: msg.id,
          kind: msg.kind,
          text: msg.text,
          emote: msg.emote,
          variant: msg.variant,
        }),
      })
        .then((res) => {
          if (res.ok) {
            setFailure((f) => (f === "rateLimited" ? null : f));
            return;
          }
          const refused = railChatFailureKind(res.status);
          if (!refused) return; // a hiccup: the message stays, the next one tries again
          // A refused message must not stay on this screen as if it had gone out.
          setMessages((prev) => prev.filter((m) => m.id !== msg.id));
          setReactions((prev) => prev.filter((r) => r.id !== msg.id));
          if (refused === "gated") gatedRef.current = true;
          setFailure(refused);
        })
        .catch(() => {});
      // Anonymous: only the kind, never a room, league, game or player.
      track("rail_chat_sent", { kind: msg.kind });
    },
    [accept, roomId],
  );

  const send = useCallback(
    (text: string): SendResult => {
      const t = text.trim();
      if (!t || !roomId) return "slow";
      if (gatedRef.current) {
        setFailure("gated");
        return "slow";
      }
      const filtered = filterChatText(t);
      if (filtered.kind === "rejected") return "rejected";
      const now = Date.now();
      if (now - lastSendRef.current < MIN_SEND_GAP_MS) return "slow";
      lastSendRef.current = now;
      const m = meRef.current;
      emit({
        id: uid(),
        senderId: m.id,
        name: m.name,
        avatar: m.avatar,
        kind: "text",
        text: filtered.text.slice(0, MAX_TEXT_LEN),
        side,
        badge: railBadge(side, guest),
        at: now,
      });
      return "sent";
    },
    [emit, roomId, side, guest],
  );

  const sendEmote = useCallback(
    (key: EmoteKey) => {
      if (!roomId) return;
      const now = Date.now();
      if (now - lastEmoteRef.current < MIN_SEND_GAP_MS) return;
      lastEmoteRef.current = now;
      const m = meRef.current;
      emit({
        id: uid(),
        senderId: m.id,
        name: m.name,
        avatar: m.avatar,
        kind: "emote",
        emote: key,
        variant: pickVariant(key),
        side,
        badge: railBadge(side, guest),
        at: now,
      });
    },
    [emit, roomId, side, guest],
  );

  const visible = useMemo(() => withoutBlocked(messages, blocked, me.id), [messages, blocked, me.id]);

  const notice = failure ? RAIL_CHAT_NOTICE[failure] : null;
  return { messages: visible, received, reactions, send, sendEmote, ready, notice };
}
