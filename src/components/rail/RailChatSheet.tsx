"use client";

import { useId } from "react";
import { RAIL_GUEST_COPY } from "@/lib/game/railErrors";

/** Which feed a player's chat sheet shows when the Rail tab is on. */
export type ChatRailTab = "chat" | "rail";

/**
 * The line above the rail chat feed (spec 2.5). A spectator is told who reads this; a player, who
 * opened the Rail tab on purpose, is told it is not the table chat.
 */
export function RailChatHint({ audience, guest = false }: { audience: "rail" | "table"; guest?: boolean }) {
  return (
    <p className="flex-none px-4 pb-1 pt-2 font-ft-body text-[14px] font-bold leading-snug text-ft-text/75">
      {audience === "rail"
        ? guest
          ? RAIL_GUEST_COPY.hint
          : "Rail chat is for the league members watching. Players only see it if they switch their Rail tab on."
        : "This is the rail: league members watching your game. Your table chat is the other tab."}
    </p>
  );
}

/**
 * The chat sheet's two tabs for a PLAYER who turned the Rail tab on (per device, off by default):
 * "Chat" is the table's own chat, "Rail" the league members watching. Presentational; the unread
 * dots come from the table (a tab that is not showing and has new messages). Both bodies are given
 * in, so the unsent text of each feed stays in its own store across a tab switch.
 */
export function ChatRailTabs({
  tab,
  onTab,
  chat,
  rail,
  railUnread = false,
}: {
  tab: ChatRailTab;
  onTab: (tab: ChatRailTab) => void;
  chat: React.ReactNode;
  rail: React.ReactNode;
  railUnread?: boolean;
}) {
  const id = useId();
  const tabs: { key: ChatRailTab; label: string }[] = [
    { key: "chat", label: "Chat" },
    { key: "rail", label: "Rail" },
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="tablist" aria-label="Chat or rail" className="flex flex-none gap-2 px-3 pb-2 pt-1">
        {tabs.map((t) => {
          const selected = tab === t.key;
          return (
            <button
              key={t.key}
              id={`${id}-tab-${t.key}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${id}-panel-${t.key}`}
              onClick={() => onTab(t.key)}
              className={`ft-press ft-press-sm relative h-11 min-w-0 flex-1 cursor-pointer rounded-full border-[3px] border-ft-ink px-3 font-ft-display text-[16px] leading-none text-ft-ink ${
                selected ? "bg-ft-gold" : "bg-ft-cream/90 hover:bg-ft-cream"
              }`}
            >
              {t.label}
              {t.key === "rail" && railUnread && !selected && (
                <>
                  <span className="sr-only">, unread messages</span>
                  <span aria-hidden className="absolute -right-[3px] -top-[3px] size-[13px] rounded-full border-[2.5px] border-ft-ink bg-ft-red" />
                </>
              )}
            </button>
          );
        })}
      </div>
      <div
        id={`${id}-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${tab}`}
        className="flex min-h-0 flex-1 flex-col"
      >
        {tab === "chat" ? chat : rail}
      </div>
    </div>
  );
}
