import { useLayoutEffect, useRef, useState } from "react";
import type { Card } from "@/engine/types";
import type { MysteryOutcome } from "./showdown";
import { Burst } from "@/components/ui/Burst";
import { EmojiMark } from "@/components/ui/EmojiMark";
import { PlayingCard } from "@/components/ui/PlayingCard";
import { Stamp } from "@/components/ui/Stamp";
import { cardDisplay } from "../cardDisplay";
import { CentreCard } from "../TableCentre";
import { laneBottom, laneCompact, pileCorner } from "../lane/laneSpot";
import { measureLane } from "../lane/measureLane";
import { faceString } from "../parts-helpers";
import { useTableSizes } from "../tableSizesContext";
import { useCopy } from "@/lib/copy/useCleanCopy";
import { plainText } from "./plainText";

/**
 * Felt versions of the short "moment" call-outs.
 * Everything here is a sticker or a toast: tilted, ink-outlined, `pointer-events-none`, and
 * kept inside the felt area (stickers over its centre, toasts under the top bar), so the hand
 * row, the action bar and the status line are never covered. Their timers live in
 * GameTableView.
 */
export type FeltMomentsProps = {
  /** The pile just burned (700ms). */
  burnFlash: boolean;
  /** A card call-out; `big` means it happened to you. Also carries "X ate the pile". */
  callout: { text: string; accent: string; big: boolean; key: number } | null;
  /** A blind card was flipped. */
  mystery: { card: Card; who: string; outcome: MysteryOutcome; key: number } | null;
  /** You ate the pile (`misplay`: a wrong card). */
  eat: { misplay: boolean; key: number } | null;
  /** The turn skipped around and came back to you. */
  /** The short "Played 2 cards!" toast; `key` restarts its fade on a new or repeated one. */
  ticker: { text: string; key: number } | null;
  error: string | null;
};

const RED_STAMP = "bg-ft-red! text-white!";

/**
 * The stickers in the message lane (DEV-567): about 60% of the centre sizes, 45% on a short band
 * (`compact`, small phones). Whole literals so Tailwind sees them.
 */
const LANE_SIZES = {
  normal: {
    gold: "text-[22px]! px-3.5! py-1.5!",
    pill: "text-[15px] px-3! py-1!",
    eat: "text-[22px] px-3! py-1.5!",
    who: "max-w-[240px] text-[12px] px-2.5! py-0.5!",
    stamp: "text-[13px]! px-2! py-1!",
    burst: "h-[72px] w-[72px]",
    burstText: "text-[13px]!",
    burstPx: 72,
  },
  compact: {
    gold: "text-[16px]! px-2.5! py-1!",
    pill: "text-[13px] px-2.5! py-0.5!",
    eat: "text-[16px] px-2.5! py-1!",
    who: "max-w-[200px] text-[11px] px-2! py-0.5!",
    stamp: "text-[11px]! px-1.5! py-0.5!",
    burst: "h-[56px] w-[56px]",
    burstText: "text-[11px]!",
    burstPx: 56,
  },
} as const;
type LaneSize = (typeof LANE_SIZES)[keyof typeof LANE_SIZES];

/** Where the lane and the pile are inside the sticker layer (px, relative to it); null: no piles on screen. */
type LaneGeometry = {
  bottom: number;
  compact: boolean;
  corner: { x: number; y: number };
  pile: { left: number; top: number; width: number; height: number };
};
const TOAST = "rounded-xl border-[3px] px-3 py-1.5 text-center font-ft-body font-bold leading-tight shadow-[3px_3px_0_#1a1340]";

/** A gold tilted sticker in bold upright display type: plain fill, no text stroke, no script font. */
function GoldSticker({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex max-w-full -rotate-[8deg] items-center justify-center gap-2 rounded-lg border-[3px] border-ft-ink bg-ft-gold px-[17px] py-2.5 text-center font-ft-display not-italic leading-none text-ft-ink shadow-[3px_3px_0_#1a1340] ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * Only two call-outs carry an icon, both asked for by the owner: skip gets the no-entry sign
 * (U+26D4), reverse the anticlockwise arrows button (U+1F504).
 */
const NO_ENTRY = "\u{26D4}";
const REVERSE_ARROWS = "\u{1F504}";
function calloutIcon(text: string): string | null {
  const t = text.trim().toLowerCase();
  return t === "skip" ? NO_ENTRY : t === "reverse" ? REVERSE_ARROWS : null;
}

function CalloutSticker({ callout, lane }: { callout: NonNullable<FeltMomentsProps["callout"]>; lane?: LaneSize }) {
  const { moments } = useTableSizes();
  const text = plainText(callout.text);
  const icon = calloutIcon(text);
  if (callout.big) {
    // Bold upright display type, plain fill, on the gold tilted sticker (no script font, no text stroke).
    return (
      <div className="ft-moment max-w-full [--ft-moment-ms:1500ms]">
        <GoldSticker className={lane ? lane.gold : moments.bigStamp}>
          {icon && <EmojiMark>{icon}</EmojiMark>}
          <span className="min-w-0">{text}</span>
        </GoldSticker>
      </div>
    );
  }
  return (
    <div
      className={`ft-moment flex max-w-full items-center gap-2 rounded-full border-[3px] border-ft-ink bg-ft-cream px-4 py-1.5 font-ft-display ${lane ? lane.pill : moments.callout} leading-tight text-ft-ink shadow-[3px_3px_0_#1a1340] [--ft-moment-ms:1500ms] [--ft-rot:-3deg]`}
    >
      <span aria-hidden className="h-3 w-3 flex-none rounded-full border-2 border-ft-ink" style={{ backgroundColor: callout.accent }} />
      {icon && <EmojiMark>{icon}</EmojiMark>}
      <span className="min-w-0 break-words">{text}</span>
    </div>
  );
}

/**
 * "Eat shit!" (and "Wrong card. Eat shit!"): bold upright display type, white on red with a 3px
 * ink outline and a hard shadow, a fork-and-plate in front (the one emoji on the felt: the owner
 * asked for it by name, so the "no emoji" rule of the other moments does not apply). The plate sits in its own flex-none
 * span (never wraps onto its own line, own emoji font so it is not a blank box in Lilita One);
 * the text wraps inside the felt. Plain white fill: no text stroke or outline.
 */
function EatSticker({ text, sizeClass }: { text: string; sizeClass: string }) {
  return (
    <span
      className={`inline-flex max-w-full -rotate-[3deg] items-center justify-center gap-2 rounded-lg border-[3px] border-ft-ink bg-ft-red px-3.5 py-2 font-ft-display not-italic leading-[1.05] text-white shadow-[3px_3px_0_#1a1340] ${sizeClass}`}
    >
      <EmojiMark>{"\u{1F37D}\u{FE0F}"}</EmojiMark>
      <span className="min-w-0 text-center">{text}</span>
    </span>
  );
}

/**
 * The mystery card in the lane: the owner's name in the lane, the flipped card ringed on the pile
 * (gold, or red when it was eaten) and its verdict stamp on the pile's corner. Always shown over
 * the pile: the engine has already moved a played card on or taken an eaten one.
 */
function MysteryOnPile({ mystery, lane, geo }: { mystery: NonNullable<FeltMomentsProps["mystery"]>; lane: LaneSize; geo: LaneGeometry }) {
  const bad = mystery.outcome === "eaten";
  const { pile, corner } = geo;
  return (
    <>
      <div className="absolute inset-x-0 flex justify-center px-3" style={{ bottom: geo.bottom }}>
        <span className={`ft-moment truncate rounded-full border-[3px] border-ft-ink bg-ft-cream py-0.5 font-ft-display text-ft-ink shadow-[2px_2px_0_#1a1340] [--ft-moment-ms:1800ms] ${lane.who}`}>
          {mystery.who === "you" ? "Your mystery card" : `${mystery.who}'s mystery card`}
        </span>
      </div>
      <div
        aria-hidden
        className={`ft-moment absolute z-[2] rounded-lg [--ft-moment-ms:1800ms] ${bad ? "shadow-[0_0_0_3px_#dc3428,2px_3px_0_3px_#1a1340]" : "shadow-[0_0_0_3px_#f9c22e,2px_3px_0_3px_#1a1340]"}`}
        style={{ left: pile.left, top: pile.top, width: pile.width, height: pile.height }}
      >
        <CentreCard card={faceString(mystery.card)} />
      </div>
      <div
        aria-hidden
        className="ft-moment absolute z-[3] [--ft-moment-ms:1800ms]"
        style={{ left: corner.x, top: corner.y, transform: "translate(-70%, -50%)" }}
      >
        <Stamp tone="teal" className={`${lane.stamp} ${bad ? RED_STAMP : ""}`}>
          {bad ? "Ouch" : "Phew"}
        </Stamp>
      </div>
    </>
  );
}

function MysterySticker({ mystery }: { mystery: NonNullable<FeltMomentsProps["mystery"]> }) {
  const { moments } = useTableSizes();
  const bad = mystery.outcome === "eaten";
  return (
    <div className="ft-moment flex flex-col items-center gap-1.5 [--ft-moment-ms:1800ms]">
      <span className={`${moments.mysteryWho} truncate rounded-full border-[3px] border-ft-ink bg-ft-cream px-3 py-0.5 font-ft-display text-ft-ink shadow-[2px_2px_0_#1a1340]`}>
        {mystery.who === "you" ? "Your mystery card" : `${mystery.who}'s mystery card`}
      </span>
      <PlayingCard card={faceString(mystery.card)} size={moments.mysteryCard} decorative />
      <Stamp tone="teal" className={`-mt-4 ${bad ? RED_STAMP : ""}`}>
        {bad ? "Ouch" : "Phew"}
      </Stamp>
    </div>
  );
}

/**
 * The sticker layer: render it inside the felt's table area (a `relative` box). With the deck and
 * pile on screen the stickers go to the message lane above them, smaller (DEV-567; the Burned!
 * burst and a mystery card's verdict sit on the pile's corner); without them (the style guide)
 * they keep the old stack over the centre.
 */
export function MomentsLayer(p: FeltMomentsProps) {
  const { moments } = useTableSizes();
  const { t } = useCopy();
  const ref = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<LaneGeometry | null>(null);
  const stickerKey = `${p.mystery?.key ?? ""}|${p.eat?.key ?? ""}|${p.burnFlash}|${p.callout?.key ?? ""}`;

  // Measured when a sticker appears (the table does not move while one shows).
  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current;
      const b = el ? measureLane(el) : null;
      if (!el || !b) {
        setGeo(null);
        return;
      }
      const c = el.getBoundingClientRect();
      setGeo({
        bottom: laneBottom(c.bottom, b.anchor.top),
        compact: laneCompact(b.anchor.top, b.limit),
        corner: pileCorner(b.pile, c),
        pile: { left: b.pile.left - c.left, top: b.pile.top - c.top, width: b.pile.right - b.pile.left, height: b.pile.bottom - b.pile.top },
      });
    };
    measure();
  }, [stickerKey]);

  const lane = geo ? LANE_SIZES[geo.compact ? "compact" : "normal"] : null;
  // One sticker at a time. A flipped mystery card shows its own outcome (burned, played or
  // eaten), so it outranks the burn burst and the ate-the-pile sticker.
  const inLane = (node: React.ReactNode) =>
    geo ? (
      <div className="absolute inset-x-0 flex justify-center px-3" style={{ bottom: geo.bottom }}>
        {node}
      </div>
    ) : null;
  const centre = p.mystery ? (
    geo && lane ? <MysteryOnPile key={p.mystery.key} mystery={p.mystery} lane={lane} geo={geo} /> : <MysterySticker key={p.mystery.key} mystery={p.mystery} />
  ) : p.eat ? (
    <div key={p.eat.key} className="ft-moment max-w-full [--ft-moment-ms:1800ms]">
      <EatSticker text={p.eat.misplay ? t("sticker.eatWrong") : t("sticker.eat")} sizeClass={lane ? lane.eat : moments.eat} />
    </div>
  ) : p.burnFlash ? (
    geo && lane ? (
      <div
        className={`ft-moment absolute ${lane.burst} [--ft-moment-ms:700ms]`}
        style={{ left: geo.corner.x - lane.burstPx * 0.7, top: geo.corner.y - lane.burstPx * 0.3 }}
      >
        <Burst className={`h-full! w-full! ${lane.burstText}`}>Burned!</Burst>
      </div>
    ) : (
      <div className={`ft-moment relative ${moments.burst} [--ft-moment-ms:700ms]`}>
        <Burst>Burned!</Burst>
      </div>
    )
  ) : p.callout ? (
    <CalloutSticker key={p.callout.key} callout={p.callout} lane={lane ?? undefined} />
  ) : null;
  // In the lane: eat and call-out stickers sit in the lane row; the mystery card and the burst
  // place themselves (on the pile's corner). Without a lane everything stays centred.
  const placedItself = !!geo && (p.mystery || (!p.eat && p.burnFlash));

  const ticker = p.ticker ? plainText(p.ticker.text) : "";
  return (
    <div
      ref={ref}
      aria-hidden
      data-testid="felt-moments"
      className="pointer-events-none absolute inset-x-2.5 bottom-2 top-0.5 z-[6]"
    >
      <div className="absolute inset-x-0 top-1 flex flex-col items-center gap-1 px-4">
        {p.error && <div className={`${TOAST} ${moments.toast} ${moments.errorMax} border-ft-red bg-ft-cream text-ft-ink`}>{p.error}</div>}
      </div>
      {ticker && p.ticker && (
        // Top-left corner of the felt: narrow (it wraps), so it stays left of the across
        // player's avatar and above the left seat.
        <div className="absolute left-0 top-0.5 w-max max-w-[22%]">
          <div key={p.ticker.key} className={`ft-moment ${TOAST} ${moments.toast} border-ft-ink bg-ft-gold px-1.5! py-1! ${moments.ticker} text-ft-ink [--ft-moment-ms:2500ms]`}>
            {ticker}
          </div>
        </div>
      )}
      {!geo ? (
        <div className="absolute inset-0 flex items-center justify-center px-3">{centre}</div>
      ) : placedItself ? (
        centre
      ) : (
        inLane(centre)
      )}
    </div>
  );
}

/**
 * Screen-reader side of the moments: a polite live region per kind (so one ending never makes
 * another read again), always mounted, text only while the moment lasts. Keep it outside the
 * stage's `inert` subtree, or nothing is announced while a sheet is open. The trailing
 * no-break space on every other key lets the same text announce twice in a row.
 */
export function MomentsAnnouncer({ won, ...p }: FeltMomentsProps & { won: boolean }) {
  const { t } = useCopy();
  const mystery = p.mystery
    ? `${p.mystery.who === "you" ? "Your" : `${p.mystery.who}'s`} mystery card, ${cardDisplay(p.mystery.card).label}. ${
        p.mystery.outcome === "eaten" ? "No luck, the pile is eaten." : p.mystery.outcome === "burned" ? "Burned." : "Played."
      }${p.mystery.key % 2 ? " " : ""}`
    : "";
  const eat = p.eat ? `${p.eat.misplay ? "Wrong card. " : ""}${t("sticker.eatAria")}${p.eat.key % 2 ? " " : ""}` : "";
  const callout = p.callout ? `${plainText(p.callout.text)}${p.callout.key % 2 ? " " : ""}` : "";
  return (
    <>
      <p role="status" aria-live="polite" className="sr-only">{mystery || eat}</p>
      <p role="status" aria-live="polite" className="sr-only">{callout}</p>
      <p role="status" aria-live="polite" className="sr-only">{p.error ? `Error: ${p.error}` : ""}</p>
      <p role="status" aria-live="polite" className="sr-only">{won ? "You're out first. You win!" : ""}</p>
    </>
  );
}
