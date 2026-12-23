import type { Card } from "@/engine";
import { PlayingCard, type PlayingCardSize } from "@/components/ui/PlayingCard";
import { cardDisplay } from "./cardDisplay";
import { faceString } from "./parts-helpers";

type State = "idle" | "selected" | "swap" | "dimmed";

/**
 * A tappable card. `selected` lifts the card 14px (transform, so row height does not change)
 * and rings it in gold; `swap` rings it in teal; `dimmed` only lowers opacity (still tappable
 * unless `disabled`). `disabled` sets both the attribute and aria-disabled. A face-down
 * card is an action (blind flip), not a toggle, so it carries no aria-pressed.
 */
export function CardButton({
  card,
  size,
  state = "idle",
  disabled = false,
  onClick,
  onPointerDown,
  dragging = false,
  touchNone = false,
  faceDown = false,
  label,
  badge,
}: {
  card: Card;
  size: Extract<PlayingCardSize, "xs" | "sm" | "md" | "xl" | "hand" | "handSm" | "handMd" | "handLg">;
  state?: State;
  disabled?: boolean;
  onClick?: () => void;
  /** Desktop drag-to-play: a press on the card (the drag hook decides whether it becomes a drag). */
  onPointerDown?: React.PointerEventHandler<HTMLButtonElement>;
  /** This card is being dragged: the source dims (the ghost follows the pointer). */
  dragging?: boolean;
  /** `touch-action: none`: a finger on this card never scrolls or zooms (your table cards, which can be swiped). */
  touchNone?: boolean;
  faceDown?: boolean;
  label?: string;
  /** Decoration drawn on the card (a stack count); lifts with the card. */
  badge?: React.ReactNode;
}) {
  const d = cardDisplay(card);
  const name = faceDown ? (label ?? "Face-down card") : (label ?? d.label);
  const ring = state === "selected" ? "border-ft-gold" : state === "swap" ? "border-ft-teal" : "";
  const pressed = state === "selected" || state === "swap";

  const classes = [
    "relative block flex-none appearance-none rounded-[9px] border-0 bg-transparent p-0",
    // A swipe must not select text or open the iOS callout; a table card has no scroller to pan, so a finger on it is ours alone.
    "select-none [-webkit-touch-callout:none]",
    touchNone ? "touch-none" : "",
    "outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-transparent",
    "focus-visible:shadow-[0_0_0_3px_#1a1340,0_0_0_6px_#f6eed6]",
    "motion-safe:transition-transform motion-safe:duration-100",
    state === "selected" ? "-translate-y-[14px]" : "",
    state === "dimmed" ? "opacity-55" : "",
    dragging ? "opacity-35" : "",
    disabled ? "cursor-not-allowed opacity-60 saturate-50" : "cursor-pointer",
    !disabled && state !== "selected" ? "motion-safe:hover:-translate-y-0.5" : "",
  ];

  return (
    <button
      type="button"
      aria-label={name}
      data-card-id={faceDown ? undefined : card.id}
      aria-pressed={faceDown ? undefined : pressed}
      aria-disabled={disabled}
      disabled={disabled}
      onClick={onClick}
      onPointerDown={onPointerDown}
      className={classes.filter(Boolean).join(" ")}
    >
      <PlayingCard card={faceString(card)} size={size} faceDown={faceDown} back="red" decorative />
      {badge}
      {ring ? (
        <span
          aria-hidden
          className={`pointer-events-none absolute -inset-[3px] rounded-[12px] border-[3px] ${ring}`}
        />
      ) : null}
    </button>
  );
}
