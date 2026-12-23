"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { subscribeRoomChat } from "@/lib/realtime/roomChannel";
import { emoteUrl, isValidEmote, pickVariant, type EmoteKey } from "./emotes";
import { displayChatText, filterChatText } from "./filter";
import { countsAsUnread } from "./unreadCount";
import { useBlockedIds } from "@/lib/moderation/blockStore";
import { withoutBlocked } from "@/lib/moderation/rules";

export type { ChatMe, ChatMessage, SendResult } from "./chatTypes";
import type { ChatMe, ChatMessage, SendResult } from "./chatTypes";

const MAX_MESSAGES = 50;
const MIN_SEND_GAP_MS = 1500;
const MAX_TEXT_LEN = 200;

function uid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
}

/**
 * Ephemeral room chat over a dedicated `room:<id>:chat` broadcast topic. No
 * database — messages live in client state only. Sends go through
 * POST /api/rooms/<id>/chat, which validates membership and broadcasts via the
 * server (the proven path; clients only subscribe). The sender appends
 * optimistically and de-dupes the server echo by message id. Emotes are chat messages too:
 * they show in the feed as an image, and `onReaction` fires once per genuinely-new emote
 * (own + received) so the table also pops it over the sender's seat. (Chat GIFs were removed
 * 2026-11-15; the emotes replaced them.)
 */
export function useRoomChat(
  roomId: string,
  me: ChatMe,
  onReaction?: (senderId: string, url: string) => void,
) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [ready, setReady] = useState(false);
  // Messages received (not capped, blocked senders left out): the unread dot compares this, never the
  // list length, which stops changing once the list holds MAX_MESSAGES.
  const [received, setReceived] = useState(0);

  const lastSendRef = useRef(0);
  const seenRef = useRef<Set<string>>(new Set());
  const lastEmoteRef = useRef(0);
  const reactionRef = useRef(onReaction);
  const meRef = useRef(me);
  // The player's own block list (DEV-592): their chat and emote bubbles are hidden on this device.
  const blocked = useBlockedIds(!!roomId);
  const blockedRef = useRef(blocked);
  useEffect(() => {
    reactionRef.current = onReaction;
    meRef.current = me;
    blockedRef.current = blocked;
  });

  // Returns true if the message was newly added (not a duplicate / echo).
  const append = useCallback((m: ChatMessage): boolean => {
    if (!m?.id || seenRef.current.has(m.id)) return false;
    seenRef.current.add(m.id);
    if (countsAsUnread(m, blockedRef.current, meRef.current.id)) setReceived((c) => c + 1);
    setMessages((prev) => {
      const next = [...prev, m];
      return next.length > MAX_MESSAGES ? next.slice(next.length - MAX_MESSAGES) : next;
    });
    return true;
  }, []);

  useEffect(() => {
    if (!roomId) return; // no-op when roomId is empty (e.g. practice mode)
    // Shared channel (see roomChannel.ts): the lobby hook releases the same topic in the very
    // commit where the table's hook acquires it, so each hook must not remove it on its own.
    // The channel is private: only authenticated room members may subscribe, and setAuth()
    // puts the user JWT on the socket first (both done by the shared helper).
    return subscribeRoomChat(roomId, {
      onChat: (raw) => {
        const m = raw as ChatMessage;
        if (m?.kind === "text") {
          // Second pass for messages from older clients (the server already filters its own).
          append({ ...m, text: displayChatText(String(m.text ?? "")) });
          return;
        }
        // An emote is listed and popped over the seat once; the sender's own echo is ignored.
        if (m?.kind === "emote" && isValidEmote(m.emote, m.variant) && append(m) && !blockedRef.current.has(m.senderId)) {
          reactionRef.current?.(m.senderId, emoteUrl(m.emote as EmoteKey, m.variant as number));
        }
      },
      onStatus: (status) => setReady(status === "SUBSCRIBED"),
    });
  }, [roomId, append]);

  const emit = useCallback(
    (msg: ChatMessage) => {
      if (!roomId) return; // no-op in practice mode
      // Optimistic local render (server echo will be de-duped by id).
      if (append(msg) && msg.kind === "emote" && msg.emote) {
        reactionRef.current?.(msg.senderId, emoteUrl(msg.emote, msg.variant ?? 0));
      }
      void fetch(`/api/rooms/${roomId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(msg),
      }).catch(() => {});
    },
    [append, roomId],
  );

  const rateOk = useCallback(() => {
    const now = Date.now();
    if (now - lastSendRef.current < MIN_SEND_GAP_MS) return false;
    lastSendRef.current = now;
    return true;
  }, []);

  const send = useCallback(
    (text: string): SendResult => {
      const t = text.trim();
      if (!t) return "slow";
      // The content filter on send (the server runs it again): links, addresses and numbers stay in the box.
      const filtered = filterChatText(t);
      if (filtered.kind === "rejected") return "rejected";
      if (!rateOk()) return "slow";
      const m = meRef.current;
      emit({
        id: uid(),
        senderId: m.id,
        name: m.name,
        avatar: m.avatar,
        kind: "text",
        text: filtered.text.slice(0, MAX_TEXT_LEN),
        at: Date.now(),
      });
      return "sent";
    },
    [emit, rateOk],
  );

  const sendEmote = useCallback(
    (key: EmoteKey) => {
      if (!roomId) return; // inert in practice mode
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
        at: now,
      });
    },
    [emit, roomId],
  );

  const visible = useMemo(() => withoutBlocked(messages, blocked, me.id), [messages, blocked, me.id]);

  return { messages: visible, received, send, sendEmote, ready };
}
