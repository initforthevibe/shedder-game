"use client";

import { useEffect, useRef } from "react";
import { avatarUrl } from "@/lib/avatars";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { Avatar } from "@/components/play/Avatar";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { TONE_CLASS } from "@/components/ui/tone";
import { isTextField, shouldFocusPopup } from "../handScroll";
import { useTableSizes } from "../tableSizesContext";
import { CountdownBar, CountdownSeconds } from "./Countdown";

export type PopupTone = "gold" | "cream" | "hero";

/**
 * Moves focus from a button inside a pop-up to the pop-up tile itself. Call it as the button
 * is pressed, before it is disabled or removed, so focus does not fall to the page body.
 */
export function focusTile(from: HTMLElement) {
  from.closest<HTMLElement>('[data-testid="table-popup"] [role="group"]')?.focus({ preventScroll: true });
}

/**
 * A felt tile centred over the felt (the table area, never the hand row, the action bar or the
 * status line), with a countdown bar along its bottom edge. The layer around it takes no taps;
 * the tile does. No dimming: the table stays visible around it. Render it inside the table
 * area (a `relative` box). `needsAction` moves focus to the first button when it appears (not
 * while you are typing in a text field, such as the desktop chat); its
 * screen-reader announcement is separate (see InterruptAnnouncer), so it works while a sheet
 * is open too.
 */
export function TablePopup({
  title,
  tone,
  children,
  deadline,
  totalMs,
  serverNow,
  needsAction = false,
  autoFocus = true,
  hint = null,
}: {
  title: string;
  tone: PopupTone;
  children: React.ReactNode;
  deadline?: number;
  totalMs?: number;
  serverNow: () => number;
  /** You must act: focus moves to the first button inside. */
  needsAction?: boolean;
  /** Set false to keep focus where it is (the styleguide shows several at once). */
  autoFocus?: boolean;
  /** A first-time hint about this window (`useWindowLine`), one small line under the content. */
  hint?: string | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { popup } = useTableSizes();
  useEffect(() => {
    if (autoFocus && shouldFocusPopup({ needsAction, inTextField: isTextField(document.activeElement) })) {
      ref.current?.querySelector<HTMLElement>("button")?.focus();
    }
  }, [needsAction, autoFocus]);

  return (
    <div
      data-testid="table-popup"
      className="pointer-events-none absolute inset-x-2.5 bottom-2 top-0.5 z-[8] flex items-center justify-center px-3"
    >
      <div
        ref={ref}
        role="group"
        aria-label={title}
        tabIndex={-1}
        className={`ft-popup-in outline-none pointer-events-auto relative flex ${popup.width} flex-col overflow-hidden rounded-[22px] border-[3px] border-ft-ink shadow-[4px_5px_0_#0d0624] ${TONE_CLASS[tone]}`}
      >
        <div className="flex items-center justify-between gap-2 px-3 pt-2.5">
          <h3 className={`font-ft-display ${popup.title} font-normal leading-none`}>{title}</h3>
          {deadline !== undefined && (
            <CountdownSeconds key={deadline} deadline={deadline} serverNow={serverNow} totalMs={totalMs} className="flex-none" />
          )}
        </div>
        <div className={`flex flex-col items-center gap-2 px-3 pb-3 pt-2 text-center font-ft-body ${popup.body} font-bold leading-tight`}>
          {children}
          {hint && <p className="m-0 text-[12px] font-semibold leading-snug opacity-75">{hint}</p>}
        </div>
        {deadline !== undefined && totalMs !== undefined && (
          <CountdownBar key={deadline} deadline={deadline} totalMs={totalMs} serverNow={serverNow} />
        )}
      </div>
    </div>
  );
}

/** A player's picture for a pop-up: the framed character, or a legacy text symbol in a ring. */
export function PopupAvatar({
  player,
  name,
  size,
  decorative = false,
}: {
  player: PlayerInfo | undefined;
  name: string;
  size: number;
  /** The name is written next to it, so the picture says nothing. */
  decorative?: boolean;
}) {
  const url = avatarUrl(player?.avatar || "♠");
  if (url) return <AvatarRing src={url} alt={decorative ? "" : name} size={size} bg="#6b3fa0" />;
  return (
    <span
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": name })}
      className="grid flex-none place-items-center overflow-hidden rounded-full border-[3px] border-ft-ink bg-ft-hero text-white shadow-[3px_3px_0_#1a1340]"
      style={{ width: size, height: size, fontSize: size * 0.5 }}
    >
      <Avatar value={player?.avatar} size={size} className="leading-none" />
    </span>
  );
}
