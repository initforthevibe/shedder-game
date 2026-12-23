"use client";

import { ringClassForAvatar } from "@/lib/avatarRing";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Card } from "@/engine/types";
import { Avatar } from "@/components/play/Avatar";
import { COPY, copyText } from "@/lib/copy/clean";
import { useCopy } from "@/lib/copy/useCleanCopy";
import TurnTimerBar from "./TurnTimerBar";
import { PlayingCard } from "@/components/ui/PlayingCard";
import { Stamp } from "@/components/ui/Stamp";
import { EmojiMark } from "@/components/ui/EmojiMark";
import { avatarUrl } from "@/lib/avatars";
import type { PlayingCardSize } from "@/components/ui/PlayingCard";
import { cardDisplay } from "./cardDisplay";
import { faceString } from "./parts-helpers";
import { aimAcross, aimSide } from "./bubbleAim";
import { useTableSizes } from "./tableSizesContext";

/*
 * Small pieces shared by the phone table's seats, centre and your place.
 *
 * Components only; non-component helpers live in parts-helpers.ts (Fast Refresh).
 *
 * Size switches (literal variants, used throughout these files):
 * - Height: below 720px tall characters are 40px; from `[@media(min-height:720px)]:` 52px.
 *   Below 600px tall (`[@media(max-height:600px)]:`) paddings tighten and the centre drops
 *   its DECK/PILE captions.
 * - Centre cards: `sm` unless the screen is at least 720px tall AND 375px wide
 *   (`[@media(min-height:720px)_and_(min-width:375px)]:`), then `md`. The width condition
 *   keeps the centre clear of the side seats on 360px phones.
 * - Side seats: 74px wide below 360px wide, 80px from 360px, 98px from 412px; their three
 *   `xs` table cards overlap (10px, 8px) below 412px and sit 4px apart from it.
 *
 * Those are the phone sizes. The desktop tiers swap in their own whole class strings, chosen in
 * ONE place (tableSizes.ts, read through useTableSizes()); with no provider the phone sizes apply.
 */

/** Gold round count badge (hand counts). */
export function CountBadge({ count, className }: { count: number; className?: string }) {
  const sz = useTableSizes();
  return (
    <span
      aria-hidden
      className={`z-[2] grid ${sz.badge} place-items-center rounded-full border-[2.5px] border-ft-ink bg-ft-gold px-1 font-ft-display leading-none text-ft-ink ${className ?? ""}`}
    >
      {count}
    </span>
  );
}

/** Ink count chip with a cream rim (deck and pile counts). */
export function CountChip({ count }: { count: number }) {
  const sz = useTableSizes();
  return (
    <span
      aria-hidden
      className={`absolute -right-[11px] -top-[9px] z-[3] grid ${sz.chip} place-items-center rounded-full border-2 border-ft-cream bg-ft-ink px-1.5 font-ft-display leading-none text-ft-cream`}
    >
      {count}
    </span>
  );
}

/**
 * A character in an ink ring. Gold halo when it is their turn. Images come from the
 * avatar key; legacy text symbols fall back to `Avatar`'s text rendering.
 */
export function SeatAvatar({ value, active, mine = false }: { value: string | null | undefined; active: boolean; mine?: boolean }) {
  const sz = useTableSizes();
  const a = mine ? sz.myAvatar : sz.avatar;
  // Images fill the ring; a legacy text symbol is centred in it.
  const isImage = avatarUrl(value || "♠") !== null;
  return (
    <span
      data-seat-avatar
      className={[
        "grid flex-none place-items-center overflow-hidden rounded-full border-[3px] border-ft-ink bg-ft-hero",
        a.box,
        // Active: the gold ring, breathing slowly (ft-turn-pulse in globals.css; still under reduced motion).
        active ? "ft-turn-pulse shadow-[0_0_0_4px_#f9c22e,3px_5px_0_4px_#1a1340]" : "shadow-[2px_3px_0_#1a1340]",
        // DEV-595: a rarity ring (box-shadow only, no size). The turn ring wins while it is their turn.
        active ? "" : ringClassForAvatar(value),
      ].join(" ")}
    >
      <Avatar
        value={value}
        size={a.px}
        className={isImage ? "h-full! w-full!" : "grid h-full w-full place-items-center leading-none"}
      />
    </span>
  );
}

/**
 * Makes a seat's avatar or name tag open the player's profile (DEV-578). Without `onOpen` (practice,
 * where bots have no account) it renders the children untouched. A plain transparent button, so the
 * seat's layout does not move; taps on cards and every other control are unaffected.
 */
export function ProfileKey({
  name,
  onOpen,
  className = "block",
  children,
}: {
  name: string;
  onOpen?: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  if (!onOpen) return <>{children}</>;
  return (
    <button
      type="button"
      data-profile-key
      aria-label={`Show profile of ${name}`}
      onClick={onOpen}
      className={`${className} cursor-pointer rounded-full border-0 bg-transparent p-0 text-inherit focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ft-gold`}
    >
      {children}
    </button>
  );
}

/**
 * A seat's name as a tag: a cream pill with ink text (gold while it is that seat's turn) in the
 * felt sticker style. Its outline and small hard shadow are box-shadows, so the tag is exactly as tall
 * as the old bare name line and the seat's layout does not move. Long names end in an ellipsis inside
 * the seat's width (the full name stays in the seat's label). `children` replaces the text (the
 * narrow-phone "Your turn" on your own place).
 */
export function NameTag({
  name,
  active,
  maxClass = "max-w-[calc(100%-6px)]",
  children,
}: {
  name: string;
  active: boolean;
  /** The tag's max width: by default the seat column's width less the outline; the across seat passes a fixed one (its column sizes to its content). */
  maxClass?: string;
  children?: React.ReactNode;
}) {
  const sz = useTableSizes();
  return (
    <span className={`block w-full max-w-full self-stretch text-center font-ft-display leading-[1.15] ${sz.name}`}>
      <span
        data-name-tag
        className={`relative z-[1] inline-block ${maxClass} truncate rounded-full px-1.5 align-top text-ft-ink shadow-[0_0_0_2px_#1a1340,1px_2px_0_2px_#0d0624] ${active ? "bg-ft-gold" : "bg-ft-cream"}`}
      >
        {children ?? name}
      </span>
    </span>
  );
}

/** Three small purple backs fanned behind a gold count badge: an opponent's hand. */
export function MiniFan({ count }: { count: number }) {
  const sz = useTableSizes();
  if (count <= 0) return null;
  const backs = Math.min(count, 3);
  const rot = backs === 1 ? ["rotate-0"] : backs === 2 ? ["-rotate-[12deg]", "rotate-[12deg]"] : ["-rotate-[20deg]", "rotate-0", "rotate-[20deg]"];
  return (
    <span aria-hidden className={`relative mb-1.5 -ml-1.5 block ${sz.fan.box} flex-none`}>
      {rot.map((r, i) => (
        <span
          key={i}
          className={`absolute bottom-0 left-1.5 ${sz.fan.back} origin-bottom rounded-[4px] border-2 border-ft-ink bg-ft-hero bg-[radial-gradient(#ffffff55_1px,transparent_1.2px)] bg-[length:5px_5px] ${r}`}
        />
      ))}
      <CountBadge count={count} className={`absolute ${sz.fan.badgePos}`} />
    </span>
  );
}

/** Small rotated sticker labels on seats ("Your turn", "2nd", "Ready", "Locked"). The shithead wears a ribbon instead (ShitheadRibbon). */
export function SeatStamp({
  tone,
  className,
  children,
}: {
  tone: "red" | "teal" | "gold" | "pink" | "blue";
  className?: string;
  children: React.ReactNode;
}) {
  const sz = useTableSizes();
  const colour =
    tone === "red"
      ? "bg-ft-red! text-white!"
      : tone === "gold"
        ? "bg-ft-gold! text-ft-ink!"
        : tone === "pink"
          ? "bg-ft-pink! text-ft-ink!"
          : tone === "blue"
            ? "bg-ft-blue! text-white!"
            : "bg-ft-teal! text-ft-ink!";
  return (
    <Stamp
      className={`pointer-events-none absolute z-[6] rounded-[7px]! border-[2.5px]! px-1.5! py-[3px]! ${sz.stamp} shadow-[2px_2px_0_#1a1340]! ${colour} ${className ?? ""}`}
    >
      {children}
    </Stamp>
  );
}

/**
 * A small sticker pill across the lower edge of an avatar ("Nominated", "Skipped"): over the
 * ring's bottom, inside the avatar's own footprint, so it never reaches the name, the cards or the
 * seat's neighbours. Place it inside a `relative` box the size of the avatar. Decorative: the
 * seat's label carries the meaning.
 */
export function AvatarPill({ className, children }: { className: string; children: React.ReactNode }) {
  const sz = useTableSizes();
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute bottom-0 left-1/2 z-[8] -translate-x-1/2 whitespace-nowrap rounded-full border-[2.5px] border-ft-ink font-ft-display text-ft-ink shadow-[2px_2px_0_#1a1340] ${sz.avatarPill} ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * The joker stand-off tag on a seat (jokerMarks), as an avatar pill: "Will eat shit" in red on the
 * receiver (who eats the pile if nobody counters), "Aggressor" in blue on whoever threw the latest
 * joker. Decorative: the seat's label says it once.
 */
export function JokerPill({ role }: { role: JokerRole }) {
  const sz = useTableSizes();
  const { t } = useCopy();
  return role === "receiver" ? (
    <AvatarPill className={`bg-ft-red text-white! ${sz.jokerPill}`}>{t("joker.pill")}</AvatarPill>
  ) : (
    <AvatarPill className={`bg-ft-blue text-white! ${sz.jokerPill}`}>Aggressor</AvatarPill>
  );
}

/** A seat's part in a joker stand-off (jokerMarks): it eats the pile if nobody counters, or it threw the latest joker. */
export type JokerRole = "receiver" | "aggressor";

/** The seat label words for a joker stand-off role (said once; the tag and the hand are aria-hidden). */
export const JOKER_LABEL: Record<JokerRole, string> = { receiver: COPY["joker.label"].web, aggressor: "aggressor" };

/** The joker role's seat label in the given copy mode. */
export function jokerLabel(role: JokerRole, clean: boolean): string {
  return role === "receiver" ? copyText("joker.label", clean) : JOKER_LABEL[role];
}

/**
 * "Skipped" for 2 s on a seat a skip just passed over (useSkippedBanners): the no-entry sign and the
 * word, on a cream pill across the avatar's lower edge. The sign is the shared EmojiMark (an
 * emoji-font stack, so it never shows as a blank box); all of it is aria-hidden (the play log
 * announces skips).
 */
export function SkippedPill() {
  return (
    <AvatarPill className="flex items-center gap-0.5 bg-ft-cream">
      <EmojiMark>{"\u26D4\uFE0F"}</EmojiMark>
      Skipped
    </AvatarPill>
  );
}

/** Slim felt-framed turn timer. Renders an empty spacer of the same height when inactive. */
export function SeatTimer({
  active,
  deadline,
  turnMs,
  serverNow,
  widthClass,
}: {
  active: boolean;
  deadline: number;
  turnMs: number;
  serverNow: () => number;
  widthClass: string;
}) {
  if (!active || deadline <= 0 || turnMs <= 0) return <span aria-hidden className={`block h-[9px] ${widthClass}`} />;
  return (
    <span
      aria-hidden
      className={`block h-[9px] overflow-hidden rounded-md border-[2.5px] border-ft-ink bg-ft-shadow ${widthClass}`}
    >
      <TurnTimerBar deadline={deadline} turnMs={turnMs} serverNow={serverNow} heightClass="h-full" />
    </span>
  );
}

/** A plain (not tappable) card on the felt, with an accessible name. */
export function StaticCard({
  card,
  size,
  faceDown = false,
  dimmed = false,
  label: labelOverride,
  badge,
}: {
  card: Card | null;
  size: "xs" | "sm" | "md" | "xl" | "hand" | "handSm" | "handMd" | "handLg";
  faceDown?: boolean;
  dimmed?: boolean;
  /** Replaces the spoken name (a stack: "7, 3 cards"). */
  label?: string;
  /** Decoration drawn on the card (a stack count). */
  badge?: React.ReactNode;
}) {
  const label = labelOverride ?? (faceDown || !card ? "Face-down card" : cardDisplay(card).label);
  return (
    <span role="img" aria-label={label} className={`relative block ${dimmed ? "brightness-[0.72] saturate-50" : ""}`}>
      <PlayingCard
        card={card && !faceDown ? faceString(card) : "2♠"}
        faceDown={faceDown || !card}
        back="red"
        size={size}
        decorative
      />
      {badge}
    </span>
  );
}

/**
 * Gold count pill for a stack of cards ("×3", "2/4"), at the bottom-left of the card's visible
 * strip so the rank above stays readable. At most 40px wide, inside the 44px strip, so the next
 * card never clips it.
 */
export function StackBadge({ text }: { text: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute bottom-1 left-1 z-[2] grid h-[20px] min-w-[26px] place-items-center rounded-full border-2 border-ft-ink bg-ft-gold px-1.5 font-ft-display text-[12px] leading-none text-ft-ink shadow-[1px_2px_0_#1a1340]"
    >
      {text}
    </span>
  );
}

/**
 * Marks a card (or a stack) that arrived in a pick-up: a small gold dot at the top right of
 * the visible strip. It shows whatever the card's legality, so it is never a "playable" hint.
 */
export function NewDot({ left }: { left: number }) {
  return (
    <span
      aria-hidden
      data-new-dot
      className="pointer-events-none absolute top-1 z-[2] size-[13px] rounded-full border-2 border-ft-ink bg-ft-gold shadow-[1px_1px_0_#1a1340]"
      style={{ left }}
    />
  );
}

/**
 * "+N" burst for a pick-up: pops in, stays about 1.2s, fades out, then removes itself. Motion
 * (the pop and the fade) is `motion-safe`, so under reduced motion it simply appears and
 * disappears. `hold` keeps it visible (the style guide). Remount it per pick-up (`key`).
 */
export function PickUpBurst({ n, hold = false, offset = 0 }: { n: number; hold?: boolean; offset?: number }) {
  const [phase, setPhase] = useState<"pre" | "show" | "out" | "gone">(hold ? "show" : "pre");
  useEffect(() => {
    if (hold) return;
    const timers = [
      setTimeout(() => setPhase("show"), 30),
      setTimeout(() => setPhase("out"), 1000),
      setTimeout(() => setPhase("gone"), 1200),
    ];
    return () => timers.forEach(clearTimeout);
  }, [hold]);
  if (phase === "gone") return null;
  return (
    <span
      aria-hidden
      data-burst
      style={offset > 0 ? { marginLeft: offset } : undefined}
      className={[
        "pointer-events-none absolute bottom-[50px] left-1 z-[80] rounded-full border-[2.5px] border-ft-ink bg-ft-gold px-2 py-0.5 font-ft-display text-[16px] leading-none text-ft-ink shadow-[2px_2px_0_#1a1340]",
        "motion-safe:transition-[opacity,transform] motion-safe:duration-200",
        phase === "pre" ? "scale-50 opacity-0" : phase === "out" ? "scale-100 opacity-0" : "scale-100 opacity-100",
      ].join(" ")}
    >
      +{n}
    </span>
  );
}

/** A purple back peeking out under a face-up table card (a remaining face-down card). */
export function Sliver({ size }: { size: Extract<PlayingCardSize, "xs" | "sm" | "md" | "xl"> }) {
  return (
    <span aria-hidden className="absolute left-0.5 top-2 z-0">
      <PlayingCard card="2♠" faceDown back="red" size={size} decorative />
    </span>
  );
}

/** Where the bubble sits: above or below the character, or beside it (to its right). */
export type BubblePlacement = "above" | "below" | "side";

/** Which edge of the character the bubble lines up with (it grows away from that edge). */
export type BubbleLean = "center" | "start" | "end";

const LEAN_CLASS: Record<BubbleLean, string> = { center: "justify-center", start: "justify-start", end: "justify-end" };

/**
 * Zero-height anchor that places a bubble above (or below) a character with flex, so the
 * bubbles need no transform to place them (their pop animation only scales). `lean` lines
 * the bubble's left (`start`), right (`end`) or middle edge up with the character. The parent
 * must be `relative`.
 */
function BubbleSlot({ placement, lean = "center", children }: { placement: BubblePlacement; lean?: BubbleLean; children: React.ReactNode }) {
  const place =
    placement === "side"
      ? "left-full top-0 h-full w-0 items-center justify-start"
      : `inset-x-0 h-0 ${LEAN_CLASS[lean]} ${placement === "below" ? "top-full items-start" : "bottom-full items-end"}`;
  return (
    <span aria-hidden data-bubble-slot className={`pointer-events-none absolute z-30 flex ${place}`}>
      {children}
    </span>
  );
}

const EDGE_GAP = 8;
/** The bubble's ink outline: the tail's `left` / `top` count from inside it. */
const FRAME = 3;
/** A leaning bubble sits this far in from the character's edge, so it grows clear of whatever is next to the seat (the Burned counter). */
const LEAN_INSET = 8;

/**
 * Keeps a bubble at least 8px from the table column's left and right edges (the screen's on a phone): after it mounts, shifts
 * it sideways (`left`, a layout offset the pop animation does not touch) by however much it
 * sticks out. Measured from its slot, so the pop's scale does not matter.
 */
function useKeepOnScreen(placement: BubblePlacement, lean: BubbleLean, contentKey?: number) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const slot = el?.parentElement;
    if (!el || !slot) return;
    // Measured on mount and again whenever the window resizes (the seat, the column and the
    // bubble's width all move then).
    const place = () => {
      el.style.left = "0px";
      const r = slot.getBoundingClientRect();
      const w = el.offsetWidth;
      const natural = placement === "side" ? r.left + 10 : lean === "start" ? r.left + LEAN_INSET : lean === "end" ? r.right - w - LEAN_INSET : r.left + r.width / 2 - w / 2;
      // The edges are the table column's (on desktop the table is only a column of the window, with
      // the side panel beside it); on the phone that column is the whole screen.
      const col = slot.closest<HTMLElement>("[data-table-col]")?.getBoundingClientRect();
      const minX = (col ? col.left : 0) + EDGE_GAP;
      const maxX = col ? col.right : document.documentElement.clientWidth;
      // The tail points at the avatar's centre line (bubbleAim.ts). The avatar is the one in the
      // slot's seat box; without one (the SHITHEAD! balloon's box is the avatar itself) aim at the box.
      const avatar = slot.parentElement?.querySelector<HTMLElement>("[data-seat-avatar]")?.getBoundingClientRect();
      const box = slot.parentElement?.getBoundingClientRect() ?? r;
      if (placement === "side") {
        const shifted = Math.min(Math.max(natural, minX), maxX - EDGE_GAP - w);
        el.style.left = `${Math.round(shifted - natural)}px`;
        const h = el.offsetHeight;
        const top = r.top + (r.height - h) / 2;
        const cy = avatar ? avatar.top + avatar.height / 2 : box.top + box.height / 2;
        el.style.setProperty("--tail", `${Math.round(aimSide({ top, height: h, target: cy })) - FRAME}px`);
      } else {
        const cx = avatar ? avatar.left + avatar.width / 2 : box.left + box.width / 2;
        const { left, tail } = aimAcross({ natural, width: w, target: cx, min: minX, max: maxX - EDGE_GAP });
        el.style.left = `${Math.round(left - natural)}px`;
        el.style.setProperty("--tail", `${Math.round(tail) - FRAME}px`);
      }
    };
    place();
    // On a resize, once now and once on the next frame (a size tier switch re-renders the seat after the event).
    let frame = 0;
    const onResize = () => {
      place();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(frame);
    };
    // contentKey: a replaced reaction remounts the bubble element, which loses the shift.
  }, [placement, lean, contentKey]);
  return ref;
}

/**
 * The little square that points a bubble at its character. Its centre sits at `--tail` along the
 * bubble's edge (set by useKeepOnScreen so the tip is on the avatar's centre line), else the middle.
 */
function BubbleTail({ placement, className }: { placement: BubblePlacement; className: string }) {
  const where =
    placement === "side"
      ? "top-[var(--tail,50%)] -left-[7px] -translate-y-1/2 border-b-[3px] border-l-[3px]"
      : placement === "below"
        ? "left-[var(--tail,50%)] -top-[7px] -translate-x-1/2 border-l-[3px] border-t-[3px]"
        : "left-[var(--tail,50%)] -bottom-[7px] -translate-x-1/2 border-b-[3px] border-r-[3px]";
  return <span className={`absolute size-3 rotate-45 border-ft-ink ${where} ${className}`} />;
}

/**
 * Felt version of the seat reaction: an emote (square, cropped toward the top so faces stay in
 * frame) or a chat GIF, 96px wide (80px below 360px wide or 720px tall), in a cream frame with an ink outline, a hard offset
 * shadow and a tail toward the character. Goes above the character; the top seat's goes beside it (below
 * would cover the deck on a short screen). The parent must be `relative`.
 */
export function FeltSeatReaction({
  reaction,
  placement = "above",
  lean = "center",
  hold = false,
  lift,
}: {
  reaction: { url: string; key: number };
  placement?: BubblePlacement;
  /** Which edge of the character the bubble lines up with (side seats and your own place). */
  lean?: BubbleLean;
  /** Keep the bubble on screen with no pop or fade (the style guide). */
  hold?: boolean;
  /** Gap under a bubble above the character (a `mb-*` class) in place of the usual 10px: clears the Shithead ribbon. */
  lift?: string;
}) {
  const sz = useTableSizes();
  const isEmote = reaction.url.startsWith("/emotes/");
  const ref = useKeepOnScreen(placement, lean, reaction.key);
  return (
    <BubbleSlot placement={placement} lean={lean}>
      <span
        ref={ref}
        key={reaction.key}
        data-felt-reaction
        className={`${hold ? "" : "ft-reaction"} relative block ${sz.bubbleW} shrink-0 rounded-2xl border-[3px] border-ft-ink bg-ft-cream p-[3px] shadow-[3px_4px_0_#1a1340] ${lean === "start" && placement !== "side" ? "ml-2" : ""} ${lean === "end" && placement !== "side" ? "mr-2" : ""} ${placement === "side" ? "ml-2.5 origin-left" : placement === "below" ? "mt-2.5 origin-top" : `${lift ?? "mb-2.5"} origin-bottom`}`}
      >
        <BubbleTail placement={placement} className="bg-ft-cream" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={reaction.url}
          alt=""
          className={`relative block w-full max-w-none rounded-[10px] ${isEmote ? "aspect-square object-cover object-[50%_25%]" : ""}`}
        />
      </span>
    </BubbleSlot>
  );
}

/**
 * Felt "SHITHEAD!" balloon over a character: cream, ink outline, offset shadow, tail down. `lift`
 * (a `mb-*` class) replaces its usual 8px gap so it clears the Shithead ribbon.
 */
export function ShitheadBalloon({ announceKey, hold = false, lift }: { announceKey: number; hold?: boolean; lift?: string }) {
  const { t } = useCopy();
  return (
    <BubbleSlot placement="above">
      <span
        key={announceKey}
        data-shithead-balloon
        className={`${hold ? "" : "ft-shithead"} relative ${lift ?? "mb-2"} block shrink-0 origin-bottom whitespace-nowrap rounded-xl border-[3px] border-ft-ink bg-ft-cream px-2 pb-0.5 pt-px font-ft-display text-[14px] leading-tight text-ft-ink shadow-[2px_3px_0_#e8372a]`}
      >
        <BubbleTail placement="above" className="bg-ft-cream" />
        {t("balloon.lastCard")}
      </span>
    </BubbleSlot>
  );
}
