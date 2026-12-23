"use client";

import { playMenuClick } from "@/lib/game/sound";

import type { TableLayout } from "./tableLayout";

/** A 44px round cream key with an icon: the top bar's and the desktop side panel's buttons. */
export function IconButton({
  label,
  dot = false,
  tipTarget,
  opensDialog = true,
  onClick,
  children,
}: {
  label: string;
  dot?: boolean;
  /** It opens a sheet or dialog (aria-haspopup). The panel's collapse keys do not. */
  opensDialog?: boolean;
  /** Marks the button as a first-time tip's target (`data-tip-target`). */
  tipTarget?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      data-tip-target={tipTarget}
      aria-label={dot ? `${label}, unread messages` : label}
      aria-haspopup={opensDialog ? "dialog" : undefined}
      onClick={onClick}
      className="ft-press ft-press-sm relative grid size-11 flex-none cursor-pointer place-items-center rounded-full border-[3px] border-ft-ink bg-ft-cream"
    >
      {children}
      {dot && (
        <span
          aria-hidden
          className="absolute -right-[3px] -top-[3px] size-[13px] rounded-full border-[2.5px] border-ft-ink bg-ft-red"
        />
      )}
    </button>
  );
}

export function MenuIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="20" height="20">
      <path d="M4 7h16M4 12h16M4 17h16" stroke="#1a1340" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

/** A page with lines: the Rules key (phone and landscape bar, desktop side panel). */
export function RulesIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="20" height="20">
      <path d="M5 4h10l4 4v12H5z M15 4v4h4 M8.5 12h7 M8.5 16h7" fill="none" stroke="#1a1340" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function ChatIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="20" height="20">
      <path d="M4 5h16v11H10l-5 4v-4H4z" fill="none" stroke="#1a1340" strokeWidth="2.6" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Room code (or the practice badge) on the left; chat, rules and menu sticker buttons on the right
 * (phone). Rules has its own key (DEV-1170): the table's rules change from level to level in Story
 * Mode, so they are one tap away. On the desktop layout chat, rules and the menu all live in the side
 * panel, so the bar keeps only the title.
 */
export function TopBar({
  roomCode,
  isPractice,
  title: titleOverride,
  extra,
  chatUnread,
  onOpenSheet,
  layout = "phone",
}: {
  roomCode?: string;
  isPractice: boolean;
  /** A title that replaces the practice or room one (the journey names its level here). */
  title?: string;
  extra?: React.ReactNode;
  chatUnread: boolean;
  onOpenSheet: (sheet: "chat" | "rules" | "menu") => void;
  layout?: TableLayout;
}) {
  const title = titleOverride ?? (isPractice ? "Practice · Unranked" : roomCode ? `Room ${roomCode}` : "Room");
  const keys = (
    <>
      <IconButton label="Chat" dot={chatUnread} onClick={() => { playMenuClick(); onOpenSheet("chat"); }}>
        <ChatIcon />
      </IconButton>
      <IconButton label="Rules" onClick={() => { playMenuClick(); onOpenSheet("rules"); }}>
        <RulesIcon />
      </IconButton>
      <IconButton label="Menu" tipTarget="menu" onClick={() => { playMenuClick(); onOpenSheet("menu"); }}>
        <MenuIcon />
      </IconButton>
    </>
  );
  if (layout === "landscape") {
    // An overlay row in the felt's top-right corner. Only the keys take taps, and the row adds no height,
    // so the felt keeps all of the window's. The title is for screen readers only (the menu shows the
    // room code): the top-left corner belongs to the message lane's toasts.
    return (
      <header className="pointer-events-none absolute inset-x-0 top-0 z-[35] flex items-start justify-end gap-2 px-5 pt-3">
        <h2 className="sr-only">{title}</h2>
        <span className="pointer-events-auto flex gap-2">
          {extra}
          {keys}
        </span>
      </header>
    );
  }
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 pl-5 pr-3.5">
      <h2 className="mr-auto min-w-0 truncate font-ft-display text-[19px] font-normal leading-tight">{title}</h2>
      {extra}
      {layout === "phone" && keys}
    </header>
  );
}
