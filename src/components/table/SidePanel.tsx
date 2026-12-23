"use client";

import { useId, useRef } from "react";
import { playMenuClick } from "@/lib/game/sound";
import type { PanelTab } from "./tableLayout";
import { ChatIcon, IconButton, MenuIcon, RulesIcon } from "./TopBar";

/** A chevron: "right" folds the panel away (to the right edge), "left" brings it back. */
function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="20" height="20">
      <path d={dir === "right" ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7"} fill="none" stroke="#1a1340" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const TABS: readonly PanelTab[] = ["chat", "rules"];

/**
 * The desktop side panel of the felt table: a "Chat" tab (the felt chat feed with its input, or
 * the play log in practice) and a "Rules" tab. It sits beside the table and never covers it, so
 * it stays usable while an interrupt pop-up needs you. Both tab bodies stay mounted (the
 * inactive one is only hidden), so a chat draft, the feed's scroll position and the emote panel
 * survive a tab switch. Presentational: the selected tab and the unread dot come from the stage.
 *
 * The header also holds the table menu key and a collapse key: on the desktop the meta controls
 * (chat, rules, menu) sit together here, as Chat and Menu do side by side on the phone's top bar.
 * Collapsed (a per-device choice) the panel is a slim rail at the right edge with Expand, Chat (with
 * the unread dot), Rules and Menu keys; Chat or Rules opens the panel on that tab.
 */
export function SidePanel({
  tab,
  onTab,
  chatLabel,
  chatUnread,
  chat,
  rules,
  width,
  inert,
  collapsed = false,
  onCollapsedChange,
  onMenu,
}: {
  tab: PanelTab;
  onTab: (tab: PanelTab) => void;
  /** "Chat", or "Play log" in practice. */
  chatLabel: string;
  /** Unread messages while the Rules tab is selected (see chatUnreadOnPanel). */
  chatUnread: boolean;
  chat: React.ReactNode;
  rules: React.ReactNode;
  /** Fixed pixel width (the styleguide); the live panel sizes itself with breakpoint classes. */
  width?: number;
  /** Everything in the panel is out of reach (a modal is open over the window). */
  inert?: boolean;
  /** Folded away to the rail. */
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Opens the table menu (the menu key lives in the panel on the desktop). */
  onMenu?: () => void;
}) {
  const id = useId();
  const tabRefs = useRef<Record<PanelTab, HTMLButtonElement | null>>({ chat: null, rules: null });
  const tabId = (t: PanelTab) => `${id}-tab-${t}`;
  const panelId = (t: PanelTab) => `${id}-panel-${t}`;

  function onKeyDown(e: React.KeyboardEvent) {
    const i = TABS.indexOf(tab);
    let next: PanelTab | null = null;
    if (e.key === "ArrowRight") next = TABS[(i + 1) % TABS.length];
    else if (e.key === "ArrowLeft") next = TABS[(i + TABS.length - 1) % TABS.length];
    else if (e.key === "Home") next = TABS[0];
    else if (e.key === "End") next = TABS[TABS.length - 1];
    if (next === null) return;
    e.preventDefault();
    onTab(next);
    tabRefs.current[next]?.focus();
  }

  const menuKey = onMenu ? (
    <IconButton label="Menu" tipTarget="menu" onClick={() => { playMenuClick(); onMenu(); }}>
      <MenuIcon />
    </IconButton>
  ) : null;

  if (collapsed) {
    const open = (t: PanelTab) => {
      onTab(t);
      onCollapsedChange?.(false);
    };
    return (
      <aside
        aria-label="Chat and rules"
        data-side-panel
        inert={inert}
        className="flex h-full min-h-0 flex-none flex-col py-2.5 pr-2.5"
      >
        <nav
          aria-label="Side panel"
          className="flex flex-col items-center gap-3 rounded-[28px] border-[3px] border-ft-ink bg-ft-panel px-2 py-3 shadow-[0_6px_0_#0d0624]"
        >
          <IconButton label="Show chat and rules" opensDialog={false} onClick={() => onCollapsedChange?.(false)}>
            <Chevron dir="left" />
          </IconButton>
          <IconButton label={chatLabel} dot={chatUnread} opensDialog={false} onClick={() => open("chat")}>
            <ChatIcon />
          </IconButton>
          <IconButton label="Rules" opensDialog={false} onClick={() => open("rules")}>
            <RulesIcon />
          </IconButton>
          {menuKey}
        </nav>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Chat and rules"
      data-side-panel
      inert={inert}
      style={width ? { width } : undefined}
      className={`flex h-full min-h-0 flex-none flex-col py-2.5 pr-2.5 ${width ? "" : "w-[320px] min-[1280px]:w-[360px]"}`}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] border-[3px] border-ft-ink bg-ft-panel shadow-[0_6px_0_#0d0624]">
        <div className="flex flex-none items-center gap-2 p-2.5 pb-2">
        <div role="tablist" aria-label="Side panel" onKeyDown={onKeyDown} className="flex min-w-0 flex-1 gap-2">
          {TABS.map((t) => {
            const selected = tab === t;
            const label = t === "chat" ? chatLabel : "Rules";
            return (
              <button
                key={t}
                ref={(el) => {
                  tabRefs.current[t] = el;
                }}
                id={tabId(t)}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={panelId(t)}
                tabIndex={selected ? 0 : -1}
                onClick={() => onTab(t)}
                className={`ft-press ft-press-sm relative h-11 min-w-0 flex-1 cursor-pointer whitespace-nowrap rounded-full border-[3px] border-ft-ink px-2 font-ft-display text-[15px] leading-none text-ft-ink min-[1280px]:px-3 min-[1280px]:text-[17px] ${
                  selected ? "bg-ft-gold" : "bg-ft-cream/90 hover:bg-ft-cream"
                }`}
              >
                {label}
                {t === "chat" && chatUnread && (
                  <>
                    <span className="sr-only">, unread messages</span>
                    <span
                      aria-hidden
                      className="absolute -right-[3px] -top-[3px] size-[13px] rounded-full border-[2.5px] border-ft-ink bg-ft-red"
                    />
                  </>
                )}
              </button>
            );
          })}
        </div>
        {menuKey}
        {onCollapsedChange && (
          <IconButton label="Hide chat and rules" opensDialog={false} onClick={() => onCollapsedChange(true)}>
            <Chevron dir="right" />
          </IconButton>
        )}
        </div>
        <div className="relative min-h-0 flex-1 border-t-[3px] border-ft-ink">
          <div
            id={panelId("chat")}
            role="tabpanel"
            aria-labelledby={tabId("chat")}
            inert={tab !== "chat"}
            className={`absolute inset-0 flex flex-col pb-2.5 ${tab === "chat" ? "" : "invisible"}`}
          >
            {chat}
          </div>
          <div
            id={panelId("rules")}
            role="tabpanel"
            aria-labelledby={tabId("rules")}
            inert={tab !== "rules"}
            className={`absolute inset-0 flex flex-col overflow-y-auto pb-2.5 pt-2.5 ${tab === "rules" ? "" : "invisible"}`}
          >
            {rules}
          </div>
        </div>
      </div>
    </aside>
  );
}
