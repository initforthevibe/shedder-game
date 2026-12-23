"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { avatarUrl, displayAvatar } from "@/lib/avatars";
import { EMOTES, emoteUrl, type EmoteKey } from "@/lib/chat/emotes";
import type { ChatMessage, SendResult } from "@/lib/chat/useRoomChat";
import { REJECTED_MESSAGE } from "@/lib/chat/filter";
import { ReportPanel } from "@/components/moderation/ReportPanel";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { PillButton } from "@/components/ui/PillButton";
import { LogChip } from "./LogChip";
import { EmoteGrid } from "../EmoteGrid";
import { playMenuClick } from "@/lib/game/sound";
import { mergeFeed, type FeedLogLine } from "./feedItems";
import { createChatDraft, useChatDraft, type ChatDraft } from "./chatDraft";

export interface FeltChatFeedProps {
  messages: ChatMessage[];
  send: (text: string) => SendResult | void;
  sendEmote: (key: EmoteKey) => void;
  me: { id: string; name: string; avatar: string };
  /** Profile id of the player who currently wears the mascot; their messages show it. Display only. */
  mascotHolderId?: string | null;
  logLines: FeedLogLine[];
  /**
   * The unsent text's store, owned by the parent so it survives this feed remounting (the phone's
   * sheet and the desktop panel are different mounts); typing re-renders only this feed.
   * Without it the feed keeps its own.
   */
  draft?: ChatDraft;
  /** The room, so a chat report carries it (DEV-592). */
  roomId?: string;
  /** A fixed line from the sender side (the rail chat's rate limit or gate), shown under the feed. */
  notice?: string | null;
}

/** The badge beside a name: players at the table are teal, a guest on the rail is cream. */
export function badgeClass(badge: string): string {
  return badge === "Guest" ? "bg-ft-cream" : "bg-ft-teal";
}

/** The small flag key beside another player's message (DEV-592): its hit area is 44px, the picture smaller. */
function ReportFlag({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Report or block ${name}`}
      title="Report or block"
      className="-mx-1.5 grid size-11 flex-none cursor-pointer place-items-center rounded-full text-ft-text/60 hover:text-ft-text focus-visible:text-ft-text"
    >
      <svg aria-hidden viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 21V4" />
        <path d="M6 5h11l-2.5 3.5L17 12H6" />
      </svg>
    </button>
  );
}

function FeltAvatar({ value }: { value: string | null }) {
  const url = value ? avatarUrl(value) : null;
  if (url) return <AvatarRing src={url} alt="" size={30} className="!shadow-[2px_2px_0_#1a1340]" />;
  // Legacy symbol avatars are text.
  return (
    <span
      aria-hidden
      className="grid size-[30px] flex-none place-items-center rounded-full border-[3px] border-ft-ink bg-ft-gold text-[15px] leading-none text-ft-ink"
    >
      {value || "♠"}
    </span>
  );
}

/** An emote message's picture and label (emotes are the chat's images since GIFs went). */
function imageFor(m: ChatMessage): { src: string; alt: string } | null {
  if (m.kind !== "emote" || !m.emote) return null;
  const label = EMOTES.find((e) => e.key === m.emote)?.label ?? "Emote";
  return { src: emoteUrl(m.emote, m.variant ?? 0), alt: label };
}

/**
 * Felt chat body for the phone table sheet: chat bubbles and play-log chips merged in time order,
 * an in-sheet emote panel and a pinned input row. Presentational: driven by props from the single
 * lifted useRoomChat subscription.
 */
export default function FeltChatFeed({ messages, send, sendEmote, me, mascotHolderId, logLines, draft, roomId, notice }: FeltChatFeedProps) {
  const feedRef = useRef<HTMLDivElement>(null);
  const [showEmotes, setShowEmotes] = useState(false);
  const [own] = useState(createChatDraft);
  const [text, setText] = useChatDraft(draft ?? own);
  const inputId = useId();
  const [reporting, setReporting] = useState<ChatMessage | null>(null);
  const [sendNote, setSendNote] = useState<string | null>(null);

  const items = useMemo(() => mergeFeed(messages, logLines), [messages, logLines]);

  // New items scroll into view.
  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight;
  }, [items.length, showEmotes]);

  function handleSend() {
    if (!text.trim()) return;
    // The content filter refused it (links, addresses, numbers): keep the text and say why.
    if (send(text) === "rejected") {
      setSendNote(REJECTED_MESSAGE);
      return;
    }
    setSendNote(null);
    setText("");
  }
  function handlePick(key: EmoteKey) {
    sendEmote(key);
    setShowEmotes(false);
  }

  if (reporting) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <ReportPanel
          reportedId={reporting.senderId}
          name={reporting.name}
          kind="chat"
          roomId={roomId}
          messageText={reporting.kind === "text" ? reporting.text : null}
          onClose={() => setReporting(null)}
        />
      </div>
    );
  }

  return (
    <FeltChatView
      items={items}
      meId={me.id}
      mascotHolderId={mascotHolderId}
      feedRef={feedRef}
      showEmotes={showEmotes}
      emotePanel={showEmotes ? <FeltEmotePanel onPick={handlePick} /> : null}
      onToggleEmotes={() => {
        if (!showEmotes) playMenuClick(); // the menu click, on opening only
        setShowEmotes((s) => !s);
      }}
      text={text}
      onText={(t) => {
        setSendNote(null);
        setText(t);
      }}
      onSend={handleSend}
      inputId={inputId}
      note={sendNote ?? notice}
      onReport={me.id ? (m) => setReporting(m) : undefined}
    />
  );
}

/** The chat's emote panel: the shared emote grid, scrolling inside the sheet or side panel. */
export function FeltEmotePanel({ onPick }: { onPick: (key: EmoteKey) => void }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
      <p className="mb-2 font-ft-display text-[16px] text-ft-text">Send an emote</p>
      <EmoteGrid columns={4} onPick={onPick} />
    </div>
  );
}

/** Markup only (no subscriptions, no fetching): used live and in the styleguide. */
export function FeltChatView({
  items,
  meId,
  mascotHolderId,
  feedRef,
  showEmotes,
  emotePanel,
  onToggleEmotes,
  text,
  onText,
  onSend,
  inputId,
  note,
  onReport,
}: {
  items: ReturnType<typeof mergeFeed>;
  meId: string;
  mascotHolderId?: string | null;
  feedRef?: React.Ref<HTMLDivElement>;
  showEmotes: boolean;
  emotePanel: React.ReactNode;
  onToggleEmotes: () => void;
  text: string;
  onText: (t: string) => void;
  onSend: () => void;
  inputId: string;
  /** A fixed line under the feed, for a refused send. */
  note?: string | null;
  /** Shows a Report key beside other players' messages (live chat only). */
  onReport?: (m: ChatMessage) => void;
}) {
  return (
    <>
      {showEmotes ? (
        emotePanel
      ) : (
        <div ref={feedRef} className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-4 py-2">
          {items.length === 0 ? (
            <p className="py-6 text-center font-ft-body text-[16px] text-ft-text/70">Say something, or send an emote.</p>
          ) : (
            items.map((it) => {
              if (it.kind === "log") return <LogChip key={it.key} text={it.text} accent={it.accent} />;
              const m = it.msg;
              const mine = m.senderId === meId;
              const img = m.kind === "text" ? null : imageFor(m);
              return (
                <div
                  key={it.key}
                  className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""} ${it.grouped ? "" : "mt-1.5"}`}
                >
                  {!mine && (
                    <span className={`w-[30px] flex-none ${it.grouped ? "" : "self-start"}`}>
                      {!it.grouped && <FeltAvatar value={displayAvatar(m.senderId, m.avatar, mascotHolderId)} />}
                    </span>
                  )}
                  <div className={`flex min-w-0 max-w-[78%] flex-col ${mine ? "items-end" : "items-start"}`}>
                    {!it.grouped && !mine && (
                      <span className="mb-0.5 px-1 font-ft-display text-[14px] leading-tight text-ft-text/85">
                        {m.name}
                        {m.badge && (
                          <span className={`ml-1.5 rounded-full border-2 border-ft-ink ${badgeClass(m.badge)} px-1.5 py-px align-middle font-ft-body text-[11px] font-extrabold uppercase leading-none tracking-wide text-ft-ink`}>
                            {m.badge}
                          </span>
                        )}
                      </span>
                    )}
                    {m.kind === "text" ? (
                      <p
                        className={`break-words rounded-[18px] border-[3px] border-ft-ink px-3.5 py-1.5 font-ft-body text-[16px] leading-snug text-ft-ink ${
                          mine ? "bg-ft-gold" : "bg-ft-cream"
                        }`}
                      >
                        {m.text}
                      </p>
                    ) : img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={img.src}
                        alt={img.alt}
                        loading="lazy"
                        title={img.alt}
                        className="size-[120px] rounded-2xl border-[3px] border-ft-ink bg-ft-ink object-cover object-[50%_25%]"
                      />
                    ) : null}
                  </div>
                  {!mine && onReport && <ReportFlag name={m.name} onClick={() => onReport(m)} />}
                </div>
              );
            })
          )}
        </div>
      )}

      {note && (
        <p role="alert" className="flex-none px-4 pt-2 font-ft-body text-[14px] font-bold text-ft-text">
          {note}
        </p>
      )}

      {/* Pinned input row */}
      <div className="flex flex-none items-center gap-2 border-t-[3px] border-ft-ink px-3 pt-2.5">
        <button
          type="button"
          onClick={onToggleEmotes}
          aria-label="Emotes"
          aria-pressed={showEmotes}
          className={`ft-press ft-press-sm relative grid size-11 flex-none cursor-pointer place-items-center rounded-full border-[3px] border-ft-ink text-ft-ink ${
            showEmotes ? "bg-ft-gold" : "bg-ft-cream"
          }`}
        >
          <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M8 14c1 1.7 2.4 2.5 4 2.5s3-.8 4-2.5" />
            <circle cx="9" cy="9.5" r="0.6" fill="currentColor" />
            <circle cx="15" cy="9.5" r="0.6" fill="currentColor" />
          </svg>
        </button>
        <label htmlFor={inputId} className="sr-only">
          Message
        </label>
        <input
          id={inputId}
          value={text}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && text.trim()) onSend();
          }}
          maxLength={200}
          placeholder="Message"
          enterKeyHint="send"
          autoComplete="off"
          className="h-11 min-w-0 flex-1 rounded-full border-[3px] border-ft-ink bg-ft-cream px-4 font-ft-body text-[16px] text-ft-ink outline-none placeholder:text-ft-ink/50 focus-visible:shadow-[0_0_0_3px_#f6eed6,0_0_0_6px_#1a1340]"
        />
        <PillButton
          size="sm"
          variant="primary"
          disabled={!text.trim()}
          onClick={onSend}
          className={`!px-4 !py-[9px] ${text.trim() ? "" : "!bg-ft-hero/40 !text-ft-text/60 !opacity-100 !saturate-100"}`}
        >
          Send
        </PillButton>
      </div>
    </>
  );
}
