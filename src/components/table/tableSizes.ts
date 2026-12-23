import type { PlayingCardSize } from "@/components/ui/PlayingCard";
import type { TableLayout } from "./tableLayout";

/*
 * Every size the felt table switches on, in ONE place. Three tiers:
 * - "phone": the phone column. Every class string and number here is exactly what the table
 *   used before the desktop tiers existed (its own size switches are the viewport media queries
 *   of the phone sizes: 600px and 720px tall, 360px and 412px wide).
 * - "desktopSm": a desktop window too short for the mid tier (under MID_MIN_HEIGHT: a 1366x768
 *   laptop has about 625px of page height, 1280x600 and 1024x576 less). It reuses the phone's
 *   sizes, including their max-height:600px tightening, plus the desktop hand controls.
 * - "desktop": the desktop column from MID_MIN_HEIGHT up to LARGE_MIN_HEIGHT (1024x768 and the
 *   like): a step up from the phone, sized to fit without scrolling the page.
 * - "desktopLg": the desktop column on a tall window (LARGE_MIN_HEIGHT and up): avatars of
 *   72/80px, bigger cards, bigger text.
 * Nothing is scaled with `zoom` or `transform`: each tier is a set of real sizes. Components read
 * the tier from `useTableSizes()` (default: phone, so the style guide and any stage without a
 * provider keep the phone look). Strings are whole literals so Tailwind sees them.
 */

export type SizeTier = "phone" | "landscape" | "desktopSm" | "desktop" | "desktopLg";

/** A desktop window at least this tall (CSS px) gets the large tier. */
export const LARGE_MIN_HEIGHT = 820;
/**
 * From this height up (and under LARGE_MIN_HEIGHT) the mid tier; shorter windows get the compact one.
 * Measured with a 17-card hand (jump bar, the tallest lower part): the mid tier is clean at 768 (felt
 * 443px) but its seats collide with the centre at 700 (felt 375px); the compact tier is clean from 576.
 */
export const MID_MIN_HEIGHT = 768;

export function sizeTierFor(layout: TableLayout, viewportHeight: number): SizeTier {
  if (layout === "phone") return "phone";
  if (layout === "landscape") return "landscape";
  if (viewportHeight >= LARGE_MIN_HEIGHT) return "desktopLg";
  return viewportHeight >= MID_MIN_HEIGHT ? "desktop" : "desktopSm";
}

export interface TableSizes {
  tier: SizeTier;
  desktop: boolean;
  /** The felt's grid (rows and paddings). */
  feltGrid: string;

  /** Opponents' avatar ring: classes and the pixel size handed to Avatar. */
  avatar: { box: string; px: number };
  /** Your own avatar ring. */
  myAvatar: { box: string; px: number };
  /** Name under an opponent, and "You". */
  name: string;
  /** Rotated sticker text ("Shithead", "Your turn"). */
  stamp: string;
  /** Where your "Your turn" sticker sits: over your avatar on the phone; beside it on desktop, clear of the Burned counter above. */
  turnStamp: string;
  /**
   * Desktop only: where your "Will eat shit" / "Aggressor" stamp sits (left of your avatar, level with
   * its lower half), below the joker hand that comes from your avatar's upper left.
   */
  jokerStampMine: string;
  /** Where the receiver's hand comes from on your place (pointerFor): flatter on the phone, steeper above the desktop stamp. */
  jokerHandMine: "bottomLeft" | "bottomLeftLow";
  /** Where "Your turn" sits while you wear the Shithead ribbon (the ribbon owns the top of the avatar): left of it, below the ribbon's tail. */
  turnStampRibbon: string;
  /**
   * The gap under a reaction bubble or the SHITHEAD! balloon above a character wearing the
   * Shithead ribbon (a `mb-[Npx]` class, per avatar: opponents and your own): the ribbon's rise
   * above the avatar (scaled up 10% in the stupid tax) plus a few px, so the bubble never covers it.
   */
  ribbonLift: { opp: string; mine: string };
  /** Width of the "nominated" pointing hand (NominatedPointer), per avatar: opponents and your own (about 0.6 of the avatar). */
  pointer: { opp: string; mine: string };
  /** Text, padding and line height of the pill across an avatar's lower edge (AvatarPill: Nominated, Skipped). */
  avatarPill: string;
  /**
   * Overrides on that pill for the joker stand-off tags (JokerPill: "Will eat shit", "Aggressor"):
   * the longest pill text, so a little tighter, to keep it off the hand-count badge beside the avatar.
   */
  jokerPill: string;
  /** Gold hand-count badge, and the ink count chip on the deck and pile. */
  badge: string;
  chip: string;
  /** The little fan of backs by an opponent's avatar. */
  fan: { box: string; back: string; badgePos: string };
  /** Landscape only: width of the lower row's right part (status line over Hand key, Pick up, Play and the emote key). */
  keysCol: string;
  /** Timer width under the across seat and your place (side seats use the seat's width). */
  timerW: string;
  /** Side seat width. */
  sideSeatW: string;
  /** Max width of the across seat's name column. */
  acrossNameMax: string;
  /** Max width of the across seat's name tag (its column sizes to its content, so the tag needs a fixed cap: the column's less the tag's outline). */
  acrossTagMax: string;
  /** Opponents' table cards. */
  oppCard: "xs" | "sm";
  /** The side seats overlap their table cards on narrow phones only. */
  compactCards: boolean;
  /** Your table cards: normally, and when you play from the table (hand empty). */
  mineCard: "sm" | "md";
  mineCardFromTable: "md" | "xl";
  /** Reaction bubble width. */
  bubbleW: string;

  centre: {
    /** null: the phone's pair (`sm`, or `md` on tall, wide-enough screens); else one card size. */
    card: null | "md" | "xl";
    emptySlot: string;
    outerGap: string;
    rowGap: string;
    label: string;
    burned: string;
    burnedNum: string;
    dirBox: string;
    dirPx: number;
    /** Offsets of the two cards under the pile's top card. */
    under: [string, string];
    seeThroughLabel: string;
    seeThroughValue: string;
  };

  hand: {
    /** PlayingCard size, width and height of a hand card. */
    size: "hand" | "handSm" | "handMd" | "handLg";
    cardW: number;
    cardH: number;
    /** Tailwind height class for cardH (the card strip and the fades). */
    cardHClass: string;
    /** Least width of each card that stays visible (handLayout's minVisible). */
    minVisible: number;
    /** Count badge pinned left, and the "n more" chip. */
    badge: string;
    more: string;
    /**
     * The previous / next button gutter at each end of the row (desktop only): its width and the
     * classes that use it, all from this one entry. The scroller sits between the gutters, so no
     * card is ever under a button. px 0 on the phone.
     */
    gutter: { px: number; margin: string; fadeL: string; fadeR: string; moreRight: string; track: string };
  };
  /** Height of the jump bar band and its chips. */
  jump: { h: string; bandPx: number; chip: string; text: string };

  status: { text: string; h: string; hTall: string; hEnd: string; hPx: number; hTallPx: number };
  action: { h: string; hPx: number; pad: string; pill: string; pillTight: string; playSlot: string; playSlotTight: string; taxPill: string; startPill: string; lock: string; chooserBtn: string; chooserReach: string; taxTimer: string };

  popup: { width: string; title: string; body: string; line: string; wait: string; chip: string; slap: string; pick: string; avatarPx: number };
  tax: { btn: string; art: PlayingCardSize; ring: string };
  moments: {
    bigStamp: string;
    callout: string;
    eat: string;
    toast: string;
    ticker: string;
    mysteryCard: "md" | "xl";
    mysteryWho: string;
    burst: string;
    errorMax: string;
  };
  /**
   * The burn moment (moments/burnMoment.ts): the cause tag over the pile (text sizes, the steal one
   * bigger), the line under it, and how far each card of the ringed fan sits from the next (px).
   */
  burn: { tag: string; tagSteal: string; who: string; fanStep: number };
  showdown: {
    pill: string;
    stamp: string;
    /** The flipped card: size, and the box that holds it (its width and height). */
    card: PlayingCardSize;
    box: string;
    /** The "Out!" burst: its box and text. */
    burst: string;
    burstFill: string;
    burstText: string;
  };
}

const PHONE: TableSizes = {
  tier: "phone",
  desktop: false,
  feltGrid:
    "grid h-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] grid-rows-[minmax(76px,auto)_minmax(0,1fr)_auto] gap-y-1.5 px-1.5 pb-3 pt-3.5 [grid-template-areas:'across_across_across'_'left_centre_right'_'me_me_me'] [@media(max-height:600px)]:grid-rows-[minmax(68px,auto)_minmax(0,1fr)_auto] [@media(max-height:600px)]:gap-y-1 [@media(max-height:600px)]:pb-2 [@media(max-height:600px)]:pt-2.5 [@media(min-height:720px)]:grid-rows-[minmax(92px,auto)_minmax(0,1fr)_auto] [@media(min-height:720px)]:pb-5 [@media(min-height:720px)]:pt-5",
  avatar: { box: "size-10 text-xl [@media(min-height:720px)]:size-[52px] [@media(min-height:720px)]:text-2xl", px: 52 },
  myAvatar: { box: "size-10 text-xl [@media(min-height:720px)]:size-[52px] [@media(min-height:720px)]:text-2xl", px: 52 },
  name: "text-[13px] [@media(min-height:720px)]:text-[14px]",
  stamp: "text-[12px]!",
  turnStamp: "-top-8 left-1/2 -translate-x-1/2 -rotate-[7deg]! [@media(max-height:600px)]:-top-5",
  // Under 375px wide there is no room left of your avatar: the sticker hides and "Your turn" takes the line of "You" (MyPlace).
  turnStampRibbon: "right-full top-[45%] mr-0.5 -rotate-[7deg]! max-[375px]:hidden",
  jokerStampMine: "right-full bottom-0 mr-0.5 -rotate-[7deg]!",
  jokerHandMine: "bottomLeftLow",
  ribbonLift: {
    opp: "mb-[21px] [@media(min-height:720px)]:mb-[26px]",
    mine: "mb-[21px] [@media(min-height:720px)]:mb-[26px]",
  },
  pointer: {
    opp: "w-[28px] [@media(min-height:720px)]:w-[32px]",
    mine: "w-[36px] [@media(min-height:720px)]:w-[46px]",
  },
  avatarPill: "px-1.5 text-[11px] leading-[14px]",
  jokerPill: "px-1! text-[10px]! tracking-[-0.01em]",
  badge: "h-[22px] min-w-[22px] text-[13px]",
  chip: "h-6 min-w-6 text-[13px]",
  fan: { box: "h-[26px] w-[26px]", back: "h-5 w-3.5", badgePos: "-bottom-1.5 -right-2" },
  keysCol: "",
  timerW: "w-16",
  sideSeatW: "w-[74px] [@media(min-width:360px)]:w-[80px] [@media(min-width:412px)]:w-[98px]",
  acrossNameMax: "max-w-[98px]",
  acrossTagMax: "max-w-[92px]",
  oppCard: "xs",
  compactCards: true,
  mineCard: "sm",
  mineCardFromTable: "md",
  bubbleW: "w-20 [@media(min-width:360px)_and_(min-height:720px)]:w-24",
  centre: {
    card: null,
    emptySlot:
      "h-[62px] w-[44px] [@media(min-height:720px)_and_(min-width:375px)]:h-[88px] [@media(min-height:720px)_and_(min-width:375px)]:w-[62px]",
    outerGap: "gap-2 [@media(max-height:600px)]:gap-1.5 [@media(min-height:720px)]:gap-2.5",
    rowGap: "gap-2 [@media(min-width:360px)]:gap-3",
    label: "text-[11px]",
    burned: "px-2.5 py-0.5 text-[12px]",
    burnedNum: "text-[14px]",
    dirBox: "size-[26px]",
    dirPx: 15,
    under: ["-rotate-[16deg] -translate-x-2 translate-y-0.5", "rotate-[12deg] translate-x-2"],
    seeThroughLabel: "text-[9px]",
    seeThroughValue: "text-[13px]",
  },
  hand: {
    size: "hand",
    cardW: 64,
    cardH: 90,
    cardHClass: "h-[90px]",
    minVisible: 44,
    badge: "size-[30px] text-[15px]",
    more: "text-[12px] leading-[18px]",
    gutter: { px: 0, margin: "", fadeL: "left-0", fadeR: "right-0", moreRight: "right-2", track: "left-3 right-3" },
  },
  jump: { h: "h-7", bandPx: 28, chip: "h-[22px] text-[12px]", text: "text-[12px]" },
  status: { text: "text-[14px]", h: "h-8", hTall: "h-11", hEnd: "h-11", hPx: 32, hTallPx: 44 },
  action: {
    h: "h-11",
    hPx: 44,
    pad: "px-3 max-[359px]:px-2",
    pill: "min-h-11 py-[7px]! max-[359px]:px-3!",
    pillTight: "min-h-11 min-w-0 px-2.5! py-[7px]! text-[13px]!",
    playSlot: "w-[92px] max-[359px]:w-[84px]",
    playSlotTight: "w-[78px]",
    taxPill: "min-h-11 py-[7px]!",
    startPill: "min-h-11 px-3! py-[7px]! text-[13px]!",
    lock: "text-[15px]",
    chooserBtn: "h-[26px] min-w-11 text-[14px]",
    chooserReach: "before:-top-[18px]",
    taxTimer: "text-[12px] leading-[18px]",
  },
  popup: {
    width: "w-[min(100%,244px)]",
    title: "text-[19px]",
    body: "text-[14px]",
    line: "text-[15px]",
    wait: "text-[18px]",
    chip: "text-[17px]",
    slap: "size-24 text-[26px]",
    pick: "text-[15px]",
    avatarPx: 30,
  },
  tax: {
    btn: "h-11 w-11 [@media(min-height:720px)]:h-16",
    art: "tax",
    ring: "h-[48px] w-[36px] [@media(min-height:720px)]:h-[68px] [@media(min-height:720px)]:w-[50px]",
  },
  moments: {
    bigStamp: "text-[34px]! px-5! py-2.5!",
    callout: "text-[20px]",
    eat: "text-[32px]",
    toast: "text-[14px]",
    ticker: "text-[11px]!",
    mysteryCard: "md",
    mysteryWho: "max-w-[240px] text-[14px]",
    burst: "h-[118px] w-[118px]",
    errorMax: "max-w-[280px]",
  },
  burn: { tag: "text-[15px]", tagSteal: "text-[19px]", who: "text-[11px]", fanStep: 12 },
  showdown: {
    pill: "max-w-[290px] text-[16px]",
    stamp: "text-[21px]!",
    card: "lg",
    box: "h-[186px] w-[130px]",
    burst: "h-[230px] w-[230px]",
    burstFill: "h-[230px]! w-[230px]!",
    burstText: "text-[34px]!",
  },
};

/** The compact desktop tier: the phone's sizes (with their short-window tightening) and the desktop hand gutters. */
const DESKTOP_SM: TableSizes = {
  ...PHONE,
  tier: "desktopSm",
  desktop: true,
  jokerHandMine: "bottomLeft",
  turnStamp: "right-full top-1/2 mr-0.5 -translate-y-1/2 -rotate-[7deg]!",
  hand: {
    ...PHONE.hand,
    minVisible: 52,
    gutter: { px: 54, margin: "mx-[54px]", fadeL: "left-[54px]", fadeR: "right-[54px]", moreRight: "right-[58px]", track: "left-[66px] right-[66px]" },
  },
};

/**
 * The landscape phone tier (DEV-588): a wide, short window under 1024px (874x402, 932x430, 812x375,
 * 667x375 and, with Safari's bars, 874x330). The felt holds the opponents and the pile in two rows
 * (across on top, left / pile / right below); your place, the hand and the keys sit in ONE row under
 * it (`lowerHeight`: the hand row only, the rest is beside it). It starts from the phone's sizes (its
 * `max-height:600px` tightening applies by itself) with smaller avatars, a smaller hand card (48x68)
 * and a status line that wraps over two lines.
 */
const LANDSCAPE: TableSizes = {
  ...PHONE,
  tier: "landscape",
  desktop: false,
  feltGrid:
    "grid h-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] gap-y-0.5 px-1.5 pb-1.5 pt-1.5 [grid-template-areas:'across_across_across'_'left_centre_right']",
  avatar: { box: "size-9 text-lg", px: 36 },
  myAvatar: { box: "size-10 text-xl", px: 40 },
  name: "text-[12px]",
  // Above your avatar (the row under the felt has no room beside it); it rises a little over the felt's lower edge.
  turnStamp: "-top-7 left-1/2 -translate-x-1/2 -rotate-[7deg]!",
  ribbonLift: { opp: "mb-[18px]", mine: "mb-[20px]" },
  fan: { box: "h-[22px] w-[22px]", back: "h-[17px] w-3", badgePos: "-bottom-1.5 -right-2" },
  timerW: "w-14",
  sideSeatW: "w-[104px]",
  acrossNameMax: "max-w-[92px]",
  acrossTagMax: "max-w-[86px]",
  mineCardFromTable: "md",
  bubbleW: "w-20",
  hand: {
    size: "handSm",
    cardW: 48,
    cardH: 68,
    cardHClass: "h-[68px]",
    minVisible: 34,
    badge: "size-[26px] text-[13px]",
    more: "text-[11px] leading-[16px]",
    gutter: { px: 0, margin: "", fadeL: "left-0", fadeR: "right-0", moreRight: "right-2", track: "left-3 right-3" },
  },
  // The status line sits above the keys in the right part of the lower row and may use two lines.
  status: { text: "text-[12px]", h: "h-8", hTall: "h-8", hEnd: "h-8", hPx: 32, hTallPx: 32 },
  keysCol: "w-[288px] max-[720px]:w-[250px]",
  // The keys fit a 288px column: Hand key, Pick up, Play and the emote key (all at least 44px tall).
  action: {
    ...PHONE.action,
    pad: "px-0",
    pill: "min-h-11 py-[7px]! px-3! text-[14px]! max-[720px]:px-2! max-[720px]:text-[13px]!",
    pillTight: "min-h-11 min-w-0 px-2.5! py-[7px]! text-[13px]!",
    playSlot: "w-[82px] max-[720px]:w-[72px]",
    playSlotTight: "w-[74px] max-[720px]:w-[68px]",
    startPill: "min-h-8 px-2.5! py-1! text-[12px]!",
  },
  moments: {
    ...PHONE.moments,
    bigStamp: "text-[26px]! px-4! py-2!",
    callout: "text-[17px]",
    eat: "text-[26px]",
    burst: "h-[100px] w-[100px]",
  },
  showdown: {
    pill: "max-w-[260px] text-[14px]",
    stamp: "text-[18px]!",
    card: "xl",
    box: "h-[110px] w-[78px]",
    burst: "h-[150px] w-[150px]",
    burstFill: "h-[150px]! w-[150px]!",
    burstText: "text-[26px]!",
  },
};

const DESKTOP: TableSizes = {
  ...PHONE,
  tier: "desktop",
  desktop: true,
  jokerHandMine: "bottomLeft",
  feltGrid:
    "grid h-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] grid-rows-[minmax(100px,auto)_minmax(0,1fr)_auto] gap-y-2 px-2 pb-4 pt-4 [grid-template-areas:'across_across_across'_'left_centre_right'_'me_me_me']",
  avatar: { box: "size-[60px] text-3xl", px: 60 },
  myAvatar: { box: "size-[68px] text-3xl", px: 68 },
  name: "text-[15px]",
  stamp: "text-[13px]!",
  turnStamp: "right-full top-1/2 mr-0.5 -translate-y-1/2 -rotate-[7deg]!",
  // Under 375px wide there is no room left of your avatar: the sticker hides and "Your turn" takes the line of "You" (MyPlace).
  turnStampRibbon: "right-full top-[45%] mr-0.5 -rotate-[7deg]! max-[375px]:hidden",
  ribbonLift: { opp: "mb-[29px]", mine: "mb-[32px]" },
  pointer: { opp: "w-[44px]", mine: "w-[58px]" },
  avatarPill: "px-2 text-[13px] leading-[17px]",
  jokerPill: "px-1.5! text-[12px]!",
  badge: "h-6 min-w-6 text-[14px]",
  chip: "h-7 min-w-7 text-[15px]",
  fan: { box: "h-[32px] w-[32px]", back: "h-6 w-[17px]", badgePos: "-bottom-1.5 -right-2.5" },
  timerW: "w-20",
  sideSeatW: "w-[150px]",
  acrossNameMax: "max-w-[130px]",
  acrossTagMax: "max-w-[124px]",
  oppCard: "sm",
  compactCards: false,
  mineCard: "md",
  mineCardFromTable: "md",
  bubbleW: "w-24",
  centre: {
    card: "md",
    emptySlot: "h-[88px] w-[62px]",
    outerGap: "gap-2.5",
    rowGap: "gap-4",
    label: "text-[12px]",
    burned: "px-3 py-1 text-[14px]",
    burnedNum: "text-[16px]",
    dirBox: "size-8",
    dirPx: 18,
    under: ["-rotate-[16deg] -translate-x-2.5 translate-y-0.5", "rotate-[12deg] translate-x-2.5"],
    seeThroughLabel: "text-[10px]",
    seeThroughValue: "text-[15px]",
  },
  hand: {
    size: "handMd",
    cardW: 72,
    cardH: 101,
    cardHClass: "h-[101px]",
    minVisible: 52,
    badge: "size-8 text-[16px]",
    more: "text-[13px] leading-[20px]",
    gutter: { px: 54, margin: "mx-[54px]", fadeL: "left-[54px]", fadeR: "right-[54px]", moreRight: "right-[58px]", track: "left-[66px] right-[66px]" },
  },
  jump: { h: "h-8", bandPx: 32, chip: "h-[26px] text-[13px]", text: "text-[13px]" },
  status: { text: "text-[15px]", h: "h-9", hTall: "h-12", hEnd: "h-12", hPx: 36, hTallPx: 48 },
  action: {
    h: "h-12",
    hPx: 48,
    pad: "px-3 max-[359px]:px-2",
    pill: "min-h-12 py-[9px]! text-[15px]!",
    pillTight: "min-h-12 min-w-0 px-3! py-[9px]! text-[15px]!",
    playSlot: "w-[104px]",
    playSlotTight: "w-[92px]",
    taxPill: "min-h-12 py-[9px]! text-[15px]!",
    startPill: "min-h-12 px-4! py-[9px]! text-[15px]!",
    lock: "text-[16px]",
    chooserBtn: "h-8 min-w-12 text-[16px]",
    chooserReach: "before:-top-3",
    taxTimer: "text-[13px] leading-5",
  },
  popup: {
    width: "w-[min(100%,300px)]",
    title: "text-[22px]",
    body: "text-[16px]",
    line: "text-[17px]",
    wait: "text-[20px]",
    chip: "text-[19px]",
    slap: "size-28 text-[30px]",
    pick: "text-[17px]",
    avatarPx: 36,
  },
  tax: {
    btn: "h-[72px] w-[52px]",
    art: "sm",
    ring: "h-[68px] w-[50px]",
  },
  moments: {
    bigStamp: "text-[40px]! px-6! py-3!",
    callout: "text-[24px]",
    eat: "text-[38px]",
    toast: "text-[16px]",
    ticker: "text-[13px]!",
    mysteryCard: "md",
    mysteryWho: "max-w-[300px] text-[16px]",
    burst: "h-[140px] w-[140px]",
    errorMax: "max-w-[400px]",
  },
  burn: { tag: "text-[17px]", tagSteal: "text-[23px]", who: "text-[12px]", fanStep: 18 },
  showdown: {
    pill: "max-w-[360px] text-[18px]",
    stamp: "text-[24px]!",
    card: "show",
    box: "h-[224px] w-[156px]",
    burst: "h-[270px] w-[270px]",
    burstFill: "h-[270px]! w-[270px]!",
    burstText: "text-[40px]!",
  },
};

const DESKTOP_LG: TableSizes = {
  ...DESKTOP,
  tier: "desktopLg",
  feltGrid:
    "grid h-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] grid-rows-[minmax(116px,auto)_minmax(0,1fr)_auto] gap-y-2.5 px-2.5 pb-5 pt-5 [grid-template-areas:'across_across_across'_'left_centre_right'_'me_me_me']",
  avatar: { box: "size-[72px] text-4xl", px: 72 },
  myAvatar: { box: "size-20 text-4xl", px: 80 },
  name: "text-[16px]",
  stamp: "text-[14px]!",
  turnStamp: "right-full top-1/2 mr-0.5 -translate-y-1/2 -rotate-[7deg]!",
  // Under 375px wide there is no room left of your avatar: the sticker hides and "Your turn" takes the line of "You" (MyPlace).
  turnStampRibbon: "right-full top-[45%] mr-0.5 -rotate-[7deg]! max-[375px]:hidden",
  ribbonLift: { opp: "mb-[34px]", mine: "mb-[37px]" },
  pointer: { opp: "w-[52px]", mine: "w-[68px]" },
  avatarPill: "px-2 text-[14px] leading-[18px]",
  jokerPill: "px-1.5! text-[13px]!",
  badge: "h-[26px] min-w-[26px] text-[15px]",
  chip: "h-[30px] min-w-[30px] text-[16px]",
  fan: { box: "h-[38px] w-[38px]", back: "h-7 w-5", badgePos: "-bottom-1.5 -right-3" },
  timerW: "w-24",
  sideSeatW: "w-[170px]",
  acrossNameMax: "max-w-[150px]",
  acrossTagMax: "max-w-[144px]",
  mineCard: "md",
  mineCardFromTable: "xl",
  bubbleW: "w-28",
  centre: {
    card: "xl",
    emptySlot: "h-[110px] w-[78px]",
    outerGap: "gap-3",
    rowGap: "gap-5",
    label: "text-[13px]",
    burned: "px-3.5 py-1 text-[15px]",
    burnedNum: "text-[18px]",
    dirBox: "size-9",
    dirPx: 20,
    under: ["-rotate-[16deg] -translate-x-3 translate-y-0.5", "rotate-[12deg] translate-x-3"],
    seeThroughLabel: "text-[11px]",
    seeThroughValue: "text-[17px]",
  },
  hand: {
    size: "handLg",
    cardW: 84,
    cardH: 118,
    cardHClass: "h-[118px]",
    minVisible: 52,
    badge: "size-9 text-[17px]",
    more: "text-[14px] leading-[22px]",
    gutter: { px: 54, margin: "mx-[54px]", fadeL: "left-[54px]", fadeR: "right-[54px]", moreRight: "right-[58px]", track: "left-[66px] right-[66px]" },
  },
  status: { text: "text-[16px]", h: "h-9", hTall: "h-12", hEnd: "h-12", hPx: 36, hTallPx: 48 },
  action: {
    h: "h-12",
    hPx: 48,
    pad: "px-3 max-[359px]:px-2",
    pill: "min-h-12 py-[9px]! text-[16px]!",
    pillTight: "min-h-12 min-w-0 px-3! py-[9px]! text-[16px]!",
    playSlot: "w-[112px]",
    playSlotTight: "w-[96px]",
    taxPill: "min-h-12 py-[9px]! text-[16px]!",
    startPill: "min-h-12 px-4! py-[9px]! text-[16px]!",
    lock: "text-[18px]",
    chooserBtn: "h-8 min-w-12 text-[17px]",
    chooserReach: "before:-top-3",
    taxTimer: "text-[14px] leading-5",
  },
  popup: {
    width: "w-[min(100%,340px)]",
    title: "text-[24px]",
    body: "text-[17px]",
    line: "text-[18px]",
    wait: "text-[22px]",
    chip: "text-[20px]",
    slap: "size-32 text-[34px]",
    pick: "text-[18px]",
    avatarPx: 40,
  },
  tax: {
    btn: "h-[96px] w-16",
    art: "md",
    ring: "h-[94px] w-[68px]",
  },
  moments: {
    bigStamp: "text-[44px]! px-7! py-3.5!",
    callout: "text-[26px]",
    eat: "text-[44px]",
    toast: "text-[17px]",
    ticker: "text-[14px]!",
    mysteryCard: "xl",
    mysteryWho: "max-w-[340px] text-[18px]",
    burst: "h-[160px] w-[160px]",
    errorMax: "max-w-[440px]",
  },
  burn: { tag: "text-[19px]", tagSteal: "text-[26px]", who: "text-[13px]", fanStep: 22 },
  showdown: {
    pill: "max-w-[400px] text-[20px]",
    stamp: "text-[27px]!",
    card: "showLg",
    box: "h-[260px] w-[182px]",
    burst: "h-[300px] w-[300px]",
    burstFill: "h-[300px]! w-[300px]!",
    burstText: "text-[46px]!",
  },
};

const TIERS: Record<SizeTier, TableSizes> = { phone: PHONE, landscape: LANDSCAPE, desktopSm: DESKTOP_SM, desktop: DESKTOP, desktopLg: DESKTOP_LG };

export function tableSizes(tier: SizeTier): TableSizes {
  return TIERS[tier];
}

/** Headroom above the hand cards (the lifted card and its ring), padding under them, gap above the row, padding under the lower part. */
const HAND_HEADROOM = 20;
const HAND_FOOT = 8;
/** The hand row sits straight under the action bar inside the module (it was 2px apart before the module). */
const HAND_GAP = 0;
/**
 * The hand module's frame on the phone and desktop layouts (DEV: hand module): its 3px ink border top and
 * bottom plus 5px of padding above the action bar (the keys never touch the border). Landscape has no module.
 */
export const MODULE_CHROME = 11;
const LOWER_FOOT = 12;
/** Padding under the landscape lower row (the safe-area inset comes on top). */
const LANDSCAPE_FOOT = 4;

/**
 * Height of the lower part (status line, action bar, hand row) without the safe-area inset,
 * when there is a hand. `tall`: the 44/48px status strip (host in the swap phase, stupid tax).
 * `jump`: the jump bar band. On the phone this is 217 (229 tall, 245 with jump, 257 both): the hand module's frame added 9px (MODULE_CHROME 11 less the 2px gap that went).
 */
export function lowerHeight(sizes: TableSizes, opts: { tall: boolean; jump: boolean }): number {
  // Landscape: your place, the status line and the keys sit beside the hand row, so the row is only as tall as it.
  if (sizes.tier === "landscape") return HAND_HEADROOM + sizes.hand.cardH + HAND_FOOT + LANDSCAPE_FOOT;
  const status = opts.tall ? sizes.status.hTallPx : sizes.status.hPx;
  const hand = HAND_HEADROOM + sizes.hand.cardH + HAND_FOOT;
  return status + MODULE_CHROME + sizes.action.hPx + HAND_GAP + hand + LOWER_FOOT + (opts.jump ? sizes.jump.bandPx : 0);
}

/**
 * The height the lower part reserves (without the safe-area inset), or null for the short,
 * content-height panel. A seated player still in the game gets `lowerHeight` whatever the hand
 * size: the felt above never grows when the hand empties or shrinks when you pick the pile up
 * (DEV-563). The status line and action bar keep their offsets from the top, so the keys never
 * move; the room the hand left stays under them. Out players and spectators keep the short panel.
 * `jump`: the jump band is part of the reservation (the caller holds it once a 16+ hand needed it).
 */
export function reservedLowerHeight(
  sizes: TableSizes,
  opts: { controls: boolean; tall: boolean; jump: boolean },
): number | null {
  return opts.controls ? lowerHeight(sizes, { tall: opts.tall, jump: opts.jump }) : null;
}

/**
 * Whether the 44px status strip stays reserved after a stupid-tax phase: once the tax showed it,
 * until the round ends (`finished`), so the strip does not shrink to 32px (the felt growing 12px)
 * the moment the tax is over. Rounds without a tax never get it.
 */
export function holdTaxStrip(held: boolean, opts: { tax: boolean; phase: string }): boolean {
  if (opts.phase === "finished") return false;
  return held || opts.tax;
}

/** Whether the jump band stays reserved: once a 16+ hand showed it, until the next deal (swap phase). */
export function holdJump(held: boolean, opts: { showJump: boolean; swapPhase: boolean }): boolean {
  if (opts.swapPhase) return opts.showJump;
  return held || opts.showJump;
}
