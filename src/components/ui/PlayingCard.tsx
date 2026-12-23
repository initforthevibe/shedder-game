import { parseCard } from "./card";

/** `xl`, `handMd`, `handLg`, `show` and `showLg` are the desktop table sizes (added beside the phone ones, which stay as they were). */
export type PlayingCardSize = "xs" | "sm" | "md" | "xl" | "hand" | "handSm" | "handMd" | "handLg" | "lg" | "show" | "showLg" | "tax";
type Size = PlayingCardSize;
type Back = "red" | "purple";

const SIZE: Record<
  Size,
  { box: string; rank: string; suit: string; pad: string; frame: string; inset: string }
> = {
  xs: {
    box: "h-[42px] w-[30px]",
    rank: "text-[12px]",
    suit: "text-[16px]",
    pad: "px-[3px] py-px",
    frame: "rounded-[6px] border-2 shadow-[2px_2px_0_#1a1340]",
    inset: "inset-[3px] rounded-[3px] border",
  },
  sm: {
    box: "h-[62px] w-[44px]",
    rank: "text-[14px]",
    suit: "text-[21px]",
    pad: "px-[5px] py-1",
    frame: "rounded-[9px] border-[3px] shadow-[3px_3px_0_#1a1340]",
    inset: "inset-1.5 rounded-[5px] border-2",
  },
  // xs on short phones, sm from 720px tall (the stupid-tax buttons): one card sized by classes.
  tax: {
    box: "h-[42px] w-[30px] [@media(min-height:720px)]:h-[62px] [@media(min-height:720px)]:w-[44px]",
    rank: "text-[12px] [@media(min-height:720px)]:text-[14px]",
    suit: "text-[16px] [@media(min-height:720px)]:text-[21px]",
    pad: "px-[3px] py-px [@media(min-height:720px)]:px-[5px] [@media(min-height:720px)]:py-1",
    frame:
      "rounded-[6px] border-2 shadow-[2px_2px_0_#1a1340] [@media(min-height:720px)]:rounded-[9px] [@media(min-height:720px)]:border-[3px] [@media(min-height:720px)]:shadow-[3px_3px_0_#1a1340]",
    inset: "inset-[3px] rounded-[3px] border [@media(min-height:720px)]:inset-1.5 [@media(min-height:720px)]:rounded-[5px] [@media(min-height:720px)]:border-2",
  },
  md: {
    box: "h-[88px] w-[62px]",
    rank: "text-[20px]",
    suit: "text-[30px]",
    pad: "px-[7px] py-1.5",
    frame: "rounded-[9px] border-[3px] shadow-[3px_3px_0_#1a1340]",
    inset: "inset-1.5 rounded-[5px] border-2",
  },
  hand: {
    box: "h-[90px] w-[64px]",
    rank: "text-[20px]",
    suit: "text-[32px]",
    pad: "px-[6px] py-1",
    frame: "rounded-[9px] border-[3px] shadow-[3px_3px_0_#1a1340]",
    inset: "inset-1.5 rounded-[5px] border-2",
  },
  // Landscape phone hand cards: 48x68 (the hand row has to fit beside your place and the keys in ~96px).
  handSm: {
    box: "h-[68px] w-[48px]",
    rank: "text-[16px]",
    suit: "text-[26px]",
    pad: "px-[5px] py-[3px]",
    frame: "rounded-[8px] border-[3px] shadow-[3px_3px_0_#1a1340]",
    inset: "inset-[5px] rounded-[4px] border-2",
  },
  // Desktop table: centre cards and your table cards on a large desktop (78x110).
  xl: {
    box: "h-[110px] w-[78px]",
    rank: "text-[24px]",
    suit: "text-[38px]",
    pad: "px-2 py-1.5",
    frame: "rounded-[10px] border-[3px] shadow-[3px_3px_0_#1a1340]",
    inset: "inset-1.5 rounded-[5px] border-2",
  },
  // Desktop hand cards: 72 wide on a mid desktop, 84 on a large one.
  handMd: {
    box: "h-[101px] w-[72px]",
    rank: "text-[22px]",
    suit: "text-[36px]",
    pad: "px-[7px] py-1",
    frame: "rounded-[9px] border-[3px] shadow-[3px_3px_0_#1a1340]",
    inset: "inset-1.5 rounded-[5px] border-2",
  },
  handLg: {
    box: "h-[118px] w-[84px]",
    rank: "text-[26px]",
    suit: "text-[42px]",
    pad: "px-2 py-1.5",
    frame: "rounded-[10px] border-[3px] shadow-[3px_3px_0_#1a1340]",
    inset: "inset-1.5 rounded-[5px] border-2",
  },
  // Desktop showdown card: 156x224 (mid) and 182x260 (large).
  show: {
    box: "h-[224px] w-[156px]",
    rank: "text-[50px]",
    suit: "text-[76px]",
    pad: "px-4 py-3.5",
    frame: "rounded-[10px] border-[3px] shadow-[3px_3px_0_#1a1340]",
    inset: "inset-1.5 rounded-[5px] border-2",
  },
  showLg: {
    box: "h-[260px] w-[182px]",
    rank: "text-[58px]",
    suit: "text-[88px]",
    pad: "px-[18px] py-4",
    frame: "rounded-[11px] border-[3px] shadow-[3px_3px_0_#1a1340]",
    inset: "inset-1.5 rounded-[5px] border-2",
  },
  lg: {
    box: "h-[186px] w-[130px]",
    rank: "text-[42px]",
    suit: "text-[64px]",
    pad: "px-3.5 py-3",
    frame: "rounded-[9px] border-[3px] shadow-[3px_3px_0_#1a1340]",
    inset: "inset-1.5 rounded-[5px] border-2",
  },
};

const BACK: Record<Back, string> = { red: "bg-ft-red", purple: "bg-ft-hero" };

/**
 * Face-up card: rank top-left, one suit glyph centred. `faceDown` shows the back
 * (`back` picks red or purple). `card="JOKER"` shows the joker face (no suit).
 * `decorative` hides the card from assistive tech, for use inside a labelled button.
 */
export function PlayingCard({
  card,
  faceDown = false,
  size = "md",
  back = "red",
  decorative = false,
  className,
}: {
  card: string;
  faceDown?: boolean;
  size?: Size;
  back?: Back;
  decorative?: boolean;
  className?: string;
}) {
  const s = SIZE[size];
  const base = `relative flex-none border-ft-ink ${s.frame} ${s.box} ${className ?? ""}`;
  const a11y = (label: string) =>
    decorative ? ({ "aria-hidden": true } as const) : ({ role: "img", "aria-label": label } as const);

  if (faceDown) {
    return (
      <div className={`${base} ${BACK[back]}`} {...a11y("Face-down card")}>
        <div
          className={`absolute border-white/50 bg-[radial-gradient(#ffffff66_1.5px,transparent_1.5px)] bg-[length:8px_8px] ${s.inset}`}
        />
      </div>
    );
  }

  const parsed = parseCard(card);
  if (parsed.joker) {
    return (
      <div className={`${base} bg-ft-face text-ft-hero`} {...a11y("Joker")}>
        <span className={`absolute left-0 top-0 font-ft-display leading-[0.95] ${s.rank} ${s.pad}`}>
          JK
        </span>
        <span className={`absolute inset-0 grid place-items-center not-italic ${s.suit}`}>★</span>
      </div>
    );
  }

  const { rank, suit, red } = parsed;
  return (
    <div className={`${base} bg-ft-face ${red ? "text-ft-red" : "text-ft-ink"}`} {...a11y(card)}>
      <span className={`absolute left-0 top-0 font-ft-display leading-[0.95] ${s.rank} ${s.pad}`}>
        {rank}
      </span>
      <span className={`absolute inset-0 grid place-items-center not-italic ${s.suit}`}>{suit}</span>
    </div>
  );
}
