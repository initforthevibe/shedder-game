"use client";

import { useId, useState } from "react";
import type { ChatMessage } from "@/lib/chat/useRoomChat";
import { FeltChatView, FeltEmotePanel } from "@/components/table/chat/FeltChatFeed";
import FeltPlayLog from "@/components/table/chat/FeltPlayLog";
import FeltRulesSheet from "@/components/table/FeltRulesSheet";
import { mergeFeed } from "@/components/table/chat/feedItems";
import { southAfricanConfig } from "@/engine";
import { SidePanel } from "@/components/table/SidePanel";
import { TableCentre } from "@/components/table/TableCentre";
import { PlayingCard } from "@/components/ui/PlayingCard";
import { panelWidth, type PanelTab } from "@/components/table/tableLayout";

const text = (id: string, senderId: string, name: string, avatar: string, t: string, at: number): ChatMessage => ({
  id, senderId, name, avatar, kind: "text", text: t, at,
});

const MESSAGES: ChatMessage[] = [
  text("1", "u2", "Mara", "frog", "who has the joker", 1),
  text("2", "u2", "Mara", "frog", "be honest", 2),
  text("3", "me", "You", "shithead", "not me", 4),
  { id: "4", senderId: "u3", name: "Jonas", avatar: "disco", kind: "emote", emote: "laughing", variant: 0, at: 5 },
  { id: "5", senderId: "me", name: "You", avatar: "shithead", kind: "emote", emote: "crying", variant: 0, at: 7 },
  text("6", "u3", "Jonas", "disco", "that is a really long message to check how the bubble wraps on a narrow phone screen", 8),
];
const LOG = [
  { id: 1, text: "Mara played 7 x2", accent: "#f9c22e", at: 3 },
  { id: 2, text: "Jonas ate the pile (9)", accent: "#e8372a", at: 6 },
];

/** A phone-sized frame like the sheet's chat area (55dvh, content scrolls, input pinned). */
function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex max-w-full flex-col gap-1 font-ft-body text-[14px] text-ft-text">
      <span>{label}</span>
      <div className="flex h-[420px] w-[360px] max-w-full flex-col rounded-[28px] border-[3px] border-ft-ink bg-ft-panel pb-3 pt-4">
        {children}
      </div>
    </div>
  );
}

const NOOP = () => {};

function ChatDemo({ items, withPanel, note, reportable = true }: { items: ReturnType<typeof mergeFeed>; withPanel?: boolean; note?: string; reportable?: boolean }) {
  const [draft, setDraft] = useState("");
  const id = useId();
  return (
    <FeltChatView
      items={items}
      meId="me"
      showEmotes={!!withPanel}
      emotePanel={<FeltEmotePanel onPick={NOOP} />}
      onToggleEmotes={NOOP}
      text={draft}
      onText={setDraft}
      onSend={() => setDraft("")}
      inputId={id}
      note={note}
      onReport={reportable ? NOOP : undefined}
    />
  );
}

export function ChatStates() {
  return (
    <div className="flex flex-wrap items-start gap-8" data-testid="chat-states">
      <Frame label="Chat, mixed content">
        <ChatDemo items={mergeFeed(MESSAGES, LOG)} />
      </Frame>
      <Frame label="Chat, a send refused by the content filter">
        <ChatDemo items={mergeFeed(MESSAGES.slice(0, 3), [])} note="Links, email addresses and phone numbers are not allowed in chat." />
      </Frame>
      <Frame label="Chat, empty">
        <ChatDemo items={[]} />
      </Frame>
      <Frame label="Emote panel">
        <ChatDemo items={[]} withPanel />
      </Frame>
      <Frame label="Play log (practice)">
        <FeltPlayLog logLines={LOG} />
      </Frame>
      <Frame label="Rules sheet, all rules on">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <FeltRulesSheet config={ALL_RULES} />
        </div>
      </Frame>
    </div>
  );
}

const SA = southAfricanConfig();
const ALL_RULES = { ...SA, prison: { ...SA.prison, noSafetyNet: true, slap: true, reverseOnDoubles: true, losersTax: true } };

/**
 * The desktop layout of the felt table at 1280px wide: the table column (760px at most) beside
 * the side panel (360px). A stand-in table (centre and a hand) keeps this page free of game
 * state; the panel is the real component. Drawn at full size inside a scroll area, never scaled.
 */
export function DesktopFrameStates() {
  const [tab, setTab] = useState<PanelTab>("chat");
  const items = mergeFeed(MESSAGES, LOG);
  return (
    <div data-testid="desktop-frame" className="flex max-w-full flex-col gap-1 font-ft-body text-[14px] text-ft-text">
      <span>Desktop layout at 1280px wide (table column plus a {panelWidth(1280)}px side panel; 320px below 1280). Stand-in table.</span>
      <div className="max-w-full overflow-x-auto">
        <div className="ft-page flex h-[560px] w-[1280px] rounded-[20px] border-[3px] border-ft-ink bg-ft-felt">
          <div className="mx-auto flex min-w-0 max-w-[760px] flex-1 flex-col px-2.5 pb-3 pt-14">
            <div className="flex min-h-0 flex-1 items-center justify-center rounded-[44px] border-[3px] border-ft-ink bg-ft-panel shadow-[0_6px_0_#0d0624]">
              <TableCentre
                drawCount={13}
                pile={[{ id: "a", rank: "K", suit: "D" }]}
                burnedCount={0}
                burnFlash={false}
                direction={1}
                config={ALL_RULES}
              />
            </div>
            <div className="flex justify-center gap-2 pt-3">
              {["9♣", "4♦", "10♠"].map((c) => (
                <PlayingCard key={c} card={c} size="hand" decorative />
              ))}
            </div>
          </div>
          <SidePanel
            tab={tab}
            onTab={setTab}
            chatLabel="Chat"
            chatUnread={tab === "rules"}
            width={panelWidth(1280)}
            chat={<ChatDemo items={items} />}
            rules={<FeltRulesSheet config={ALL_RULES} />}
          />
        </div>
      </div>
    </div>
  );
}
