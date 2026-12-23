"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { TrickFlash } from "./TrickBadge";
import type { Card } from "@/engine/types";
import type { GameView } from "@/engine";
import type { SeatView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import FeltRulesSheet from "./FeltRulesSheet";
import { FeltPage } from "@/components/ui/FeltPage";
import { PillButton } from "@/components/ui/PillButton";
import { JumpBar } from "./JumpBar";
import { ActionBar, WindowPills, windowPillShown } from "./ActionBar";
import { HandRow, type HandMode } from "./HandRow";
import { isTextField, shouldClearOnEscape } from "./handScroll";
import { holdJump, holdTaxStrip, reservedLowerHeight, tableSizes } from "./tableSizes";
import { TableSizesProvider, useSizeTier } from "./tableSizesContext";
import { MenuSheet } from "./MenuSheet";
import { Sheet } from "./Sheet";
import { SheetCue } from "./SheetCue";
import { StatusStrip } from "./StatusStrip";
import { StackChooser } from "./StackChooser";
import { drawnSelection, isSelectable } from "./cardRules";
import { dragSelection, filterDropIds } from "./dragPlay";
import { DragCard } from "./DragCard";
import { CardFlights } from "./cardFlight/CardFlights";
import { createFlightController } from "./cardFlight/flightController";
import { useFeltDrag, type CardDragApi } from "./useFeltDrag";
import {
  JUMP_BAR_MIN_CARDS,
  chooserStack,
  groupHand,
  jumpTargets,
  pickFromStack,
  stackPicked,
  toggleStack,
  type HandStack,
} from "./handGroups";
import { arrivedIds, pickUpBetween } from "./handArrivals";
import { handLayout } from "./handLayout";
import { sortHand, type SortMode } from "./handSort";
import { placeSeats, type SeatPosition } from "./seatLayout";
import { nominatedSeat } from "@/lib/game/nomination";
import { jokerMarks } from "@/lib/game/jokerMarks";
import type { BurnCentre } from "./moments/BurnOverlay";
import { stealRoleOf, type BurnMoment } from "./moments/burnMoment";
import { actionCue } from "./actionZone";
import { EmptyHand, HandModule } from "./HandModule";
import { useSkippedBanners } from "@/lib/game/useSkippedBanners";
import type { GameEvent } from "@/engine/types";
import { statusLine } from "./statusLine";
import { TopBar } from "./TopBar";
import { RotateNotice } from "./RotateNotice";
import { OpponentSeat } from "./OpponentSeat";
import { TableCentre } from "./TableCentre";
import { MyPlace } from "./MyPlace";
import { TaxBar } from "./TaxBar";
import { TaxTakePanel } from "./TaxCards";
import { handIdAt, handIndexOf, NO_TAX_PICK, pickGive, pickTake, type TaxPick } from "./taxPick";
import { nameFor, playerFor } from "./parts-helpers";
import { useHandGroup } from "@/lib/game/handGroupPref";
import { TableTip } from "./TableTip";
import { useTouchDevice } from "./useTouchDevice";
import { markTipSeen } from "@/lib/game/tips/tipsPref";
import { actInterruptKey, SHEET_BLOCKED_NOTE_MS, sheetBlockedNote } from "./popups/interruptState";
import { SidePanel } from "./SidePanel";
import { PlayerProfilePopup } from "./PlayerProfilePopup";
import type { LoadPlayerCard } from "@/lib/game/playerCardClient";
import { chatUnreadOnPanel, chatVisibleOnPanel, type PanelTab, type TableLayout } from "./tableLayout";
import { useSidePanelCollapsed } from "@/lib/game/sidePanelPref";
import type { TableSkinId } from "@/lib/table/skins";
import { FeltSurface } from "./skins/FeltSurface";

/** What the table stage needs from `GameTableView`: the view, the player's own state, the senders and the layers over the felt. */
export type TableStageProps = {
  view: GameView;
  legal: LegalActions;
  seat: number | null;
  players: PlayerInfo[];
  mySeatData: SeatView | null;
  isMyTurn: boolean;
  // selection and play
  selected: string[];
  onToggleCard: (id: string) => void;
  onBlindFlip: (holeIndex: number) => void;
  /** Plays exactly these cards (the ones the stage draws as selected). */
  onPlay: (cardIds: string[]) => void;
  onPickUp: () => void;
  /** Replaces the stored selection with these ids (grouped taps and the stack chooser). */
  onSetSelection: (ids: string[]) => void;
  // swap
  swapHandId: string | null;
  swapFaceUpId: string | null;
  onSwapSelectHand: (id: string) => void;
  onSwapSelectFaceUp: (id: string) => void;
  onLockSwap: () => void;
  myLockedSwap: boolean;
  /** Swaps made this swap phase (the coach points at Done after the first). */
  swapsDone: number;
  swapPending: string[];
  hostId: string;
  currentUserId: string;
  onForceStart: () => void;
  // table visuals
  burnFlash: boolean;
  /** A burn moment is running (moments/burnMoment.ts): the pile fan, the cause tag and a steal's pills. */
  burn?: (BurnCentre & { moment: BurnMoment }) | null;
  reactions?: Record<string, { url: string; key: number }>;
  // chat and menu
  feed: React.ReactNode;
  messageCount: number;
  disableChat: boolean;
  onPlayAgain?: () => void;
  onQuit?: () => void;
  /** The journey draws a picture behind the stage: the felt page background goes transparent. */
  showBackdrop?: boolean;
  /** The felt's skin (DEV-1009): colours, pattern and rim stickers; sizes and layout are untouched. */
  skin?: TableSkinId;
  /** The table menu's skin picker (live, practice and journey tables; absent in the style guide). */
  skinPicker?: React.ReactNode;
  serverNow: () => number;
  send: (action: Record<string, unknown>) => Promise<void>;
  announce?: { seat: number; key: number } | null;
  /** Emote picker (seated players only). */
  emotePicker?: React.ReactNode;
  roomCode?: string;
  isPractice: boolean;
  /** A top bar title that replaces the practice or room one (the journey, DEV-594). */
  title?: string;
  extra?: React.ReactNode;
  /** The felt moment stickers (a layer that fills the table area; see moments/Moments.tsx). */
  moments?: React.ReactNode;
  /** A sticker is showing in the message lane (call-out, eat, mystery, Burned!): card tips wait for it. */
  stickerShowing?: boolean;
  /** The interrupt pop-up (slap, joker stand-off, ace nomination); a layer over the felt that takes taps. */
  popup?: React.ReactNode;
  /** The game-over screen is showing over the stage: everything here goes inert and sheets close. */
  gameOver?: boolean;
  /**
   * Looks up a player's profile card for the popup that opens on a tap on a seat's avatar or name
   * (DEV-578). The live table passes it; practice leaves it out, so bots are not tappable and
   * nothing is requested.
   */
  loadProfile?: LoadPlayerCard;
  /** A last-card showdown is running (first-time tips wait for it). */
  showdown?: boolean;
  /** "phone": a full-height column with sheets for chat and rules. "desktop": the table in a centre column plus a side panel. */
  layout: TableLayout;
  /** The latest event batch (for the seats' "Skipped" banners). */
  lastEvents?: { events: GameEvent[]; seq: number };
  /**
   * The event batch the card flight reads (other players' plays). Unlike `lastEvents` it is always
   * the latest batch; `holdFlights` says a held view, a showdown or a burn moment owns the display,
   * so that batch starts no flight (and a late one never flies after the moment).
   */
  flightEvents?: { events: GameEvent[]; seq: number };
  holdFlights?: boolean;
  /** The last send error (live); a new one makes your pending flights fly back. */
  lastError?: string | null;
  /**
   * The rail (league spectating): a read-only table. When given, it stands where the action bar is (a
   * status strip "You're on the rail") and the first-time tips are off. A spectator has `seat: null`, so
   * there is no hand, no drag and no emote key anyway. Nothing changes for a seated player.
   */
  railStrip?: React.ReactNode;
  /** The rail's small layer over the felt: "N watching" and the reaction strip (see components/rail/RailOverlay). */
  railLayer?: React.ReactNode;
  /** Replaces the chat tab / sheet title ("Rail chat" for a spectator); default "Chat", or "Play log" in practice. */
  chatLabel?: string;
  /** Extra rows at the foot of the menu sheet (the player's Rail chat switch in a league room). */
  menuExtra?: React.ReactNode;
};

const NO_DRAG_IDS: ReadonlySet<string> = new Set();

const idsKey = (cards: Card[] | undefined) => (cards ?? []).map((c) => c.id).join(",");

export type SheetKind = "chat" | "rules" | "menu";

/** Where each seat position sits on the felt's grid (named areas, so an empty seat leaves a calm gap). */
const AREA: Record<Exclude<SeatPosition, "bottom">, string> = {
  across: "[grid-area:across] justify-self-center self-start",
  left: "[grid-area:left] justify-self-start self-center",
  right: "[grid-area:right] justify-self-end self-center",
};

/**
 * The felt table. Phone layout: a fixed full-height column of top bar, felt (flex-1) and a
 * bottom area. Height budget (see parts.tsx for the size switch at 720px tall):
 * top bar 56px, bottom area 208px + safe-area inset, felt gets the rest.
 * Desktop layout: the same column (max 760px wide, centred in the space left of the panel)
 * beside a SidePanel with Chat and Rules tabs; only the menu is still a sheet. The table
 * column keeps the same place in the tree in both layouts, so resizing across 1024px keeps
 * its state (selection, tax picks, pop-ups, hand scroll).
 */
export default function TableStage(p: TableStageProps) {
  const { view, legal, seat, players, mySeatData } = p;
  // Sheets open only on a tap (top bar buttons, or Rules inside the menu).
  const [openSheet, setOpenSheet] = useState<SheetKind | null>(null);
  const desktop = p.layout === "desktop";
  const landscape = p.layout === "landscape";
  const chatLabel = p.chatLabel ?? (p.disableChat ? "Play log" : "Chat");
  // The size tier (phone, desktop, large desktop) and every size the table's pieces read; they get
  // it through context, so the phone keeps exactly the sizes it always had.
  const sizes = tableSizes(useSizeTier(p.layout));
  // Desktop side panel: the selected tab. Chat and rules never open as sheets there.
  const [panelTab, setPanelTab] = useState<PanelTab>("chat");
  // Desktop side panel folded to its rail: a per-device choice (`shithead.sidePanel`).
  const [panelCollapsed, setPanelCollapsed] = useSidePanelCollapsed();
  // Unread chat: remember the message count last seen while the chat
  // sheet was open (phone) or the Chat tab was shown (desktop). Updated in the open/close
  // handlers and, for the tab, in a guarded set during render; never in an effect.
  const [seenCount, setSeenCount] = useState(p.messageCount);
  const chatUnread = desktop
    ? chatUnreadOnPanel({ messageCount: p.messageCount, seenCount, tab: panelTab, collapsed: panelCollapsed })
    : p.messageCount > seenCount && openSheet !== "chat";
  // The window grew to desktop with a chat or rules sheet open: hand it over to the panel.
  if (desktop && (openSheet === "chat" || openSheet === "rules")) {
    setPanelTab(openSheet);
    setOpenSheet(null);
  }
  if (desktop && chatVisibleOnPanel({ tab: panelTab, collapsed: panelCollapsed }) && seenCount !== p.messageCount) {
    setSeenCount(p.messageCount);
  }
  // An interrupt that needs your action (slap, counter, nominate) closes any open sheet, so its
  // pop-up is reachable, and no sheet can be opened over it while it lasts. Compares with the
  // previous render's key kept in state (set during render, guarded), so the close fires once
  // per new such moment and never from an effect.
  const actKey = actInterruptKey(view, legal);
  const [blockedNote, setBlockedNote] = useState<string | null>(null);
  const blockedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (blockedTimer.current) clearTimeout(blockedTimer.current);
  }, []);
  // A user tap on a sheet key: while a pop-up needs you nothing opens, and a short note says why.
  function tapSheet(kind: SheetKind) {
    const note = sheetBlockedNote(true, actKey);
    if (note !== null && !(desktop && kind !== "menu")) {
      setBlockedNote(note);
      if (blockedTimer.current) clearTimeout(blockedTimer.current);
      blockedTimer.current = setTimeout(() => setBlockedNote(null), SHEET_BLOCKED_NOTE_MS);
      return;
    }
    openSheetAs(kind);
  }
  function openSheetAs(kind: SheetKind | null) {
    if (desktop && kind !== null && kind !== "menu") {
      // No chat or rules sheet on desktop: they are the side panel's tabs, which never cover the
      // table, so an interrupt does not block them. A folded panel opens on that tab.
      setPanelTab(kind);
      if (panelCollapsed) setPanelCollapsed(false);
      return;
    }
    if (kind !== null && actKey !== null) return;
    if (kind === "chat" || openSheet === "chat") setSeenCount(p.messageCount);
    setOpenSheet(kind);
  }

  const [seenActKey, setSeenActKey] = useState(actKey);
  if (seenActKey !== actKey) {
    setSeenActKey(actKey);
    if (actKey !== null && openSheet !== null) openSheetAs(null);
  }

  // The game-over screen covers the stage and is modal: close any open sheet (guarded, set
  // during render) so nothing is left open behind it.
  if (p.gameOver && openSheet !== null) openSheetAs(null);

  // Player profile popup (DEV-578): tap an avatar or name tag. Live tables only (`loadProfile`);
  // practice bots have no account and make no request. It never opens over a pop-up that needs you,
  // a last-card showdown or the game-over screen, and closes if one starts (guarded, set in render).
  const [profileId, setProfileId] = useState<string | null>(null);
  const profileBlocked = actKey !== null || p.showdown === true || p.gameOver === true;
  if (profileId !== null && (profileBlocked || !p.loadProfile)) setProfileId(null);
  const openProfile = (id: string) => {
    if (!p.loadProfile || profileBlocked || openSheet !== null) return;
    setProfileId(id);
  };

  // Display-only sort; lives here so it survives the hand row unmounting when the hand empties.
  const [sortMode, setSortMode] = useState<SortMode>("deal");

  // Hand row width: measured with a ResizeObserver on the scroller (content box). 0 until
  // measured, so handLayout returns the non-scrolling layout on first paint.
  const [rowEl, setRowEl] = useState<HTMLDivElement | null>(null);
  const [rowWidth, setRowWidth] = useState(0);
  useEffect(() => {
    if (!rowEl) return;
    // The scroller's content width. The desktop's button gutters are margins outside it, always
    // there, so they never feed back into the layout.
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      setRowWidth(Math.round(w));
    });
    ro.observe(rowEl);
    return () => ro.disconnect();
  }, [rowEl]);

  const isSwapPhase = view.phase === "swap";
  // Stupid tax: everyone sees it on the felt; the winner picks a card to take and one to give.
  // The picks live here (not in the game's card selection) and are cleared when the winner's
  // part is over (set during render, guarded, like the other keyed state above).
  const tax = view.phase === "stupidTax" ? view.stupidTax : null;
  const taxWinner = tax !== null && legal.canStupidTax && seat !== null;
  const [taxPick, setTaxPick] = useState<TaxPick>(NO_TAX_PICK);
  if (!taxWinner && (taxPick.take !== null || taxPick.give !== null)) setTaxPick(NO_TAX_PICK);
  const turnMs = view.config.timers.turnMs;
  const placed = placeSeats(view.seats.length, seat);
  const bottomSeat = placed.find((s) => s.position === "bottom")?.seat ?? 0;
  const nameOfSeat = (i: number) => nameFor(playerFor(players, view.seats[i]?.playerId ?? ""));

  const status = statusLine({
    view,
    mySeat: seat,
    nameOf: nameOfSeat,
    legal,
    swapPending: p.swapPending,
  });

  // Hand, selection and the lower part.
  const hand = useMemo(() => mySeatData?.hand ?? [], [mySeatData]);
  const displayHand = useMemo(() => sortHand(hand, sortMode), [hand, sortMode]);
  // Group by rank (display only). The Hand key is always there while you are in the game (any hand
  // size, even an empty one), so a grouped hand can always be turned off.
  const [groupPref, setGroupPref] = useHandGroup();
  const grouped = groupPref && !taxWinner;
  const stacks = useMemo<HandStack[]>(
    () =>
      grouped
        ? groupHand(displayHand)
        : displayHand.map((c) => ({ key: c.id, rank: c.rank, cards: [c] })),
    [grouped, displayHand],
  );
  const layout = handLayout({ count: stacks.length, rowWidth, cardWidth: sizes.hand.cardW, minVisible: sizes.hand.minVisible });
  const handMode: HandMode = isSwapPhase
    ? p.myLockedSwap ? "inert" : "swap"
    : taxWinner
      ? "give"
      : view.phase === "turn" && p.isMyTurn ? "play" : "inert";
  const faceUpCards = mySeatData?.faceUp ?? [];
  const drawnIds = mySeatData
    ? drawnSelection(p.selected, hand, faceUpCards, { legal, handEmpty: hand.length === 0 }, {
        hand: handMode === "play",
        faceUp: !isSwapPhase && tax === null,
      })
    : [];
  const selectedCards = drawnIds
    .map((id) => hand.find((c) => c.id === id) ?? faceUpCards.find((c) => c.id === id))
    .filter((c): c is Card => c !== undefined);
  const selectionPool = [...hand, ...faceUpCards];
  // Escape clears the selection (the cards drawn as selected, and the stupid-tax picks) when
  // nothing else owns the key: not while a sheet, the game-over screen, the emote panel or a
  // pop-up that needs you is open, and not while focus is in the side panel (the chat, its GIF
  // picker, the rules). The listener is attached once; it reads the latest values from a ref
  // that an effect keeps current.
  const drawnCount = drawnIds.length;
  const taxPickCount = (taxPick.take ? 1 : 0) + (taxPick.give ? 1 : 0);
  const sheetUp = openSheet !== null || p.gameOver === true || profileId !== null;
  const popupNeedsYou = actKey !== null;
  const { onSetSelection } = p;
  const escapeRef = useRef({ drawnCount, taxPickCount, sheetUp, popupNeedsYou, onSetSelection });
  useEffect(() => {
    escapeRef.current = { drawnCount, taxPickCount, sheetUp, popupNeedsYou, onSetSelection };
  });
  useEffect(() => {
    if (!desktop) return; // Escape clears the selection on the desktop layout only
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const cur = escapeRef.current;
      const active = document.activeElement;
      // The emote and Hand panels own Escape while open (each closes itself).
      const emoteOpen = document.querySelector('[role="group"][aria-label="Emotes"], [role="group"][aria-label="Hand tools"]') !== null;
      const inSidePanel = active?.closest("[data-side-panel]") != null;
      if (
        !shouldClearOnEscape({
          selectionCount: cur.drawnCount + cur.taxPickCount,
          sheetOpen: cur.sheetUp || emoteOpen || inSidePanel,
          popupNeedsYou: cur.popupNeedsYou,
          inTextField: isTextField(active),
        })
      )
        return;
      e.preventDefault();
      if (cur.drawnCount > 0) cur.onSetSelection([]);
      setTaxPick(NO_TAX_PICK);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [desktop]);
  // Drag to play: a mouse or pen on the desktop layout, a finger (swipe up) on the phone layout. Your turn in
  // the turn phase, nothing covering the table (a showdown makes your cells inert).
  const dragEnabled = handMode === "play" && !sheetUp && !popupNeedsYou && mySeatData !== null;
  const dragCtx = { legal, handEmpty: hand.length === 0 };
  const canDragSelect = (id: string) =>
    hand.some((c) => c.id === id) ? isSelectable(id, "hand", dragCtx) : isSelectable(id, "faceUp", dragCtx);
  // A drop plays the ids grabbed at drag start (carried by the drag session), if all are still there and
  // selectable; never the selection read from state, which a quick flick can outrun.
  // Card flight (DEV-542, DEV-557 step 5): your Play starts the cards flying to the pile at once, before
  // the server answers; the ghost is removed when the view shows the cards, and flies back if it never does.
  const [flights] = useState(createFlightController);
  const landing = useSyncExternalStore(flights.subscribe, flights.getLanding, flights.getLanding);
  useEffect(() => () => flights.dispose(), [flights]);
  const playOwn = (ids: string[], fromDrag = false) => {
    if (seat !== null) {
      const cards = ids.map((id) => selectionPool.find((c) => c.id === id)).filter((c): c is Card => c !== undefined);
      flights.startOwn({ cards, handIds: new Set(hand.map((c) => c.id)), mySeat: seat, fromDrag });
    }
    p.onPlay(ids);
  };
  const touchDevice = useTouchDevice();
  const feltDrag = useFeltDrag({
    enabled: dragEnabled,
    mode: desktop ? "desktop" : "phone",
    onDrop: (ids) => {
      const ok = filterDropIds({ ids, pool: selectionPool, canSelect: canDragSelect });
      if (!ok) return;
      playOwn(ok, true);
      if (!desktop) markTipSeen("turn.swipe"); // you found it: the swipe tip is done
    },
  });
  // The cards that dim while dragged, and the ghost's cards, are the drawn selection: drag start made the
  // grabbed card the selection, so ghost and Play label show what a drop sends.
  const drawnKey = drawnIds.join(",");
  const dragging = feltDrag.dragging;
  const dragIdSet = useMemo<ReadonlySet<string>>(
    () => (dragging ? new Set(drawnKey ? drawnKey.split(",") : []) : NO_DRAG_IDS),
    [dragging, drawnKey],
  );
  // `onPress` is stable (it calls the latest handler through a ref kept current by an effect), so the
  // memoised hand cards do not re-render with every stage render.
  const pressRef = useRef<CardDragApi["onPress"]>(() => {});
  useEffect(() => {
    pressRef.current = (e, cardId, stackIds) => {
      const next = dragSelection({ cardId, selection: drawnIds, pool: selectionPool, canSelect: canDragSelect, stackIds });
      if (!next) return;
      feltDrag.press(e, () => {
        if (next.join(",") !== drawnKey) p.onSetSelection(next);
        return next;
      });
    };
  });
  const dragApi = useMemo<CardDragApi | undefined>(
    () => (dragEnabled ? { ids: dragIdSet, onPress: (e, cardId, stackIds) => pressRef.current(e, cardId, stackIds) } : undefined),
    [dragEnabled, dragIdSet],
  );
  const draggedCards = feltDrag.dragging ? selectedCards : [];
  // The hand card picked to give back, by id (the engine addresses it by index in the hand).
  const giveHandId = taxPick.give?.zone === "hand" ? handIdAt(hand, taxPick.give.index) : null;
  const activeChooser =
    grouped && handMode === "play" ? chooserStack(stacks, drawnIds) : null;
  // Pick-up moment: when my hand gains the whole pile (see `isPickUp`), mark the arrived cards
  // and show "+N". Compares with the previous render's hand and pile by keeping them in state
  // (set during render, guarded, so it settles in one extra pass). The marks end on my next
  // action: another hand change, a change of selection, or a swap pick.
  const handIds = useMemo(() => hand.map((c) => c.id), [hand]);
  const handKey = handIds.join(",");
  const pileIds = useMemo(() => view.pile.map((c) => c.id), [view.pile]);
  const pileKey = pileIds.join(",");
  const faceUpKey = idsKey(mySeatData?.faceUp);
  // The view changed: your pending ghosts learn whether it now shows their cards (on the pile, or gone from
  // your hand and table cards). A layout effect, so the pile's landing card is hidden before the next paint.
  useLayoutEffect(() => {
    flights.viewChanged(new Set(pileKey ? pileKey.split(",") : []), new Set([...handKey.split(","), ...faceUpKey.split(",")]));
  }, [flights, pileKey, handKey, faceUpKey]);
  // A new event batch (other players' plays, or your own play that did not come from Play) starts its
  // flights once, when it is delivered with its view; the batch seen at mount does not fly.
  const flightSeq = p.flightEvents?.seq ?? null;
  const flightSeenRef = useRef(flightSeq);
  const { flightEvents, holdFlights, showdown: showdownNow } = p;
  const burning = p.burn != null;
  useLayoutEffect(() => {
    if (flightSeq === null || flightSeq === flightSeenRef.current) return;
    flightSeenRef.current = flightSeq;
    if (!flightEvents) return;
    flights.startBatch({ events: flightEvents.events, mySeat: seat, suppressed: holdFlights === true || showdownNow === true || burning });
  }, [flights, flightSeq, flightEvents, holdFlights, showdownNow, burning, seat]);
  // The server refused the move: what flew to the pile flies back.
  const sendError = p.lastError ?? null;
  useEffect(() => {
    if (sendError) flights.refused();
  }, [flights, sendError]);
  const actionKey = `${drawnIds.join(",")}|${p.swapHandId ?? ""}|${p.swapFaceUpId ?? ""}`;
  const [seen, setSeen] = useState({ handKey, pileKey, handIds, pileIds, phase: view.phase });
  const [arrivals, setArrivals] = useState<{ ids: string[]; token: number; actionKey: string } | null>(null);
  if (seen.handKey !== handKey || seen.pileKey !== pileKey || seen.phase !== view.phase) {
    setSeen({ handKey, pileKey, handIds, pileIds, phase: view.phase });
    // A new round (live rooms keep this stage mounted) ends any marks and is never a pick-up.
    const newRound = seen.phase === "finished" || view.phase === "swap";
    if (newRound) {
      if (arrivals) setArrivals(null);
    } else if (seen.handKey !== handKey) {
      const pickedUp = pickUpBetween({
        prevPhase: seen.phase,
        nextPhase: view.phase,
        prevPileIds: seen.pileIds,
        nextPileIds: pileIds,
        prevHand: seen.handIds,
        nextHand: handIds,
      });
      setArrivals(
        pickedUp ? { ids: arrivedIds(seen.handIds, handIds), token: (arrivals?.token ?? 0) + 1, actionKey } : null,
      );
    }
  } else if (arrivals && arrivals.actionKey !== actionKey) {
    setArrivals(null);
  }
  const arrivedSet = useMemo<ReadonlySet<string>>(() => new Set(arrivals?.ids ?? []), [arrivals]);
  const burst = arrivals ? { n: arrivals.ids.length, token: arrivals.token } : null;

  const seated = mySeatData !== null && seat !== null;
  const isOut = mySeatData?.out ?? false;
  const showControls = seated && !isOut;
  const showHand = showControls && hand.length > 0;
  // The action zone cue (DEV-669): glow where you must act, dim your cards while you wait.
  const cue = actionCue({
    turnPhase: view.phase === "turn",
    myTurn: p.isMyTurn,
    out: isOut || !seated,
    interrupt: view.interrupt !== null,
    held: tax !== null || p.showdown === true || p.burn != null || p.gameOver === true,
    handCount: hand.length,
    faceUpCount: mySeatData?.faceUp.length ?? 0,
    holeCount: mySeatData?.holeCount ?? 0,
  });
  // The jump bar is its own 28px band above the hand row: 16+ cards, Group off.
  const showJump = showHand && !landscape && !grouped && layout.scrolls && hand.length >= JUMP_BAR_MIN_CARDS;
  // The jump band stays reserved once a 16+ hand needed it, so emptying the hand later never grows the felt.
  const [jumpHeld, setJumpHeld] = useState(false);
  const jumpNext = holdJump(jumpHeld, { showJump, swapPhase: isSwapPhase });
  if (jumpNext !== jumpHeld) setJumpHeld(jumpNext);
  const targets = useMemo(() => jumpTargets(displayHand), [displayHand]);
  const othersPlaying = view.phase === "turn" && view.activeSeat !== seat && !isOut;
  // The host's "Start anyway" (swap phase): the status strip keeps its 44px height for the
  // host through the whole swap phase, so nothing jumps when the pill appears.
  const isHost = p.hostId === p.currentUserId;
  // The stupid-tax sentence can run to two lines, so that status strip is 44px tall as well.
  // On the desktop "Start anyway" sits in the action bar beside the emote key, so the strip stays short.
  // It stays 44px for the rest of the round once the tax showed it, so the felt does not grow 12px when the tax ends.
  const [taxStripHeld, setTaxStripHeld] = useState(false);
  const taxStripNext = holdTaxStrip(taxStripHeld, { tax: tax !== null, phase: view.phase });
  if (taxStripNext !== taxStripHeld) setTaxStripHeld(taxStripNext);
  const tallStrip = (isSwapPhase && isHost && !desktop && !landscape) || taxStripNext;
  const lowerReserved = reservedLowerHeight(sizes, { controls: showControls, tall: tallStrip, jump: jumpNext || showJump });
  const startAnyway =
    isSwapPhase && p.swapPending.length > 0 && isHost ? (
      <PillButton
        variant="secondary"
        size="sm"
        className={sizes.action.startPill}
        onClick={p.onForceStart}
      >
        Start anyway
      </PillButton>
    ) : null;

  // Shared by opponents and your place (your place reads its own seat from mySeatData).
  const myProps = (i: number) => {
    const sv = view.seats[i];
    return {
      player: playerFor(players, sv.playerId),
      isActive: view.activeSeat === i,
      isSwapPhase,
      finishedOrder: view.finishedOrder,
      turnDeadline: view.turnDeadline,
      turnMs,
      serverNow: p.serverNow,
      reaction: p.reactions?.[sv.playerId],
      announceKey: p.announce?.seat === i ? p.announce.key : undefined,
      onOpenProfile: p.loadProfile ? () => openProfile(sv.playerId) : undefined,
    };
  };
  const seatProps = (i: number) => ({ seatView: view.seats[i], ...myProps(i) });
  // The seat under an Ace nomination, until it answers or eats the pile (a pointing hand and a tag).
  const nominated = nominatedSeat(view);
  // An open joker stand-off: who eats the pile if nobody counters (the hand and "Will eat shit") and
  // who threw the latest joker ("Aggressor"). Both move on a counter and go when the window ends.
  const marks = jokerMarks(view);
  const jokerRole = (i: number) => (marks.receiver === i ? "receiver" : marks.aggressor === i ? "aggressor" : undefined);
  // Seats a skip just passed over: a "Skipped" pill for 2 s each.
  const skipped = useSkippedBanners(p.lastEvents, view);
  // A burn moment's turn steal: "Stole the turn" on the stealer, "Turn stolen" on the seat whose turn it was.
  const stealOf = (i: number) => stealRoleOf(p.burn?.moment, i);

  // Your place: on the felt's bottom edge (phone, desktop), or at the left end of the lower row (landscape).
  const meSlot = (
    <div
      data-seat-slot={seat ?? bottomSeat}
      inert={p.showdown === true}
      className={landscape ? "flex-none self-end" : "self-end justify-self-center [grid-area:me]"}
    >
      {mySeatData && seat !== null ? (
        <MyPlace
          {...myProps(seat)}
          mySeat={mySeatData}
          legal={legal}
          isMyTurn={p.isMyTurn}
          cueZone={cue.zone}
          dimCards={cue.dim}
          selected={drawnIds}
          swapFaceUpId={p.swapFaceUpId}
          onToggleCard={p.onToggleCard}
          onSwapSelectFaceUp={p.onSwapSelectFaceUp}
          onBlindFlip={p.onBlindFlip}
          drag={dragApi}
          nominated={nominated === seat}
          joker={jokerRole(seat)}
          skipped={skipped[seat] !== undefined}
          steal={stealOf(seat)}
          tax={
            taxWinner
              ? { role: "winner", pick: taxPick, onGive: (zone, index) => setTaxPick((cur) => pickGive(cur, zone, index)) }
              : tax?.shitheadSeat === seat
                ? { role: "shithead" }
                : undefined
          }
        />
      ) : view.seats[bottomSeat] ? (
        <OpponentSeat {...seatProps(bottomSeat)} taxShithead={tax?.shitheadSeat === bottomSeat} layout="horizontal" position="bottom" nominated={nominated === bottomSeat} joker={jokerRole(bottomSeat)} skipped={skipped[bottomSeat] !== undefined} steal={stealOf(bottomSeat)} />
      ) : null}
    </div>
  );

  const statusEl = (
    <StatusStrip
      text={status}
      othersPlaying={othersPlaying}
      aside={desktop ? undefined : startAnyway}
      overlay={
        activeChooser && p.isMyTurn ? (
          <StackChooser
            stack={activeChooser}
            picked={stackPicked(activeChooser, drawnIds).length}
            onPick={(n) => p.onSetSelection(pickFromStack(drawnIds, activeChooser, n))}
          />
        ) : undefined
      }
      tall={tallStrip}
      wrap={tax !== null || landscape}
      end={seated && isOut ? p.emotePicker : undefined}
    />
  );

  const controlsEl = (
    <>
      {tax !== null && (showControls || seat === null) && (
        <TaxBar
          isWinner={taxWinner}
          seat={seat}
          pick={taxPick}
          deadline={view.turnDeadline}
          serverNow={p.serverNow}
          send={p.send}
          emotePicker={p.emotePicker}
        />
      )}
      {showControls && tax === null && (
        <ActionBar
          view={view}
          legal={legal}
          isMyTurn={p.isMyTurn}
          selectedCards={selectedCards}
          onPlay={() => playOwn(drawnIds)}
          onPickUp={p.onPickUp}
          serverNow={p.serverNow}
          onLockSwap={p.onLockSwap}
          myLockedSwap={p.myLockedSwap}
          send={p.send}
          sortMode={showControls ? sortMode : null}
          onSetSort={setSortMode}
          grouped={grouped}
          onSetGrouped={setGroupPref}
          emotePicker={p.emotePicker}
          endExtra={desktop ? startAnyway : undefined}
        />
      )}
      {p.railStrip}
    </>
  );

  const pickedUpNote = (
    <p role="status" aria-live="polite" className="sr-only">
      {arrivals ? `You picked up ${arrivals.ids.length}${arrivals.token % 2 ? "\u00a0" : ""}` : ""}
    </p>
  );

  const handEl = showHand ? (
    <div
      data-tip-target="hand"
      className={`${landscape ? "min-w-0 flex-1" : ""} ${cue.zone === "hand" && landscape ? "ft-zone-cue" : ""} ${cue.dim ? "ft-zone-dim" : ""}`}
    >
      <HandRow
        stacks={stacks}
        cardCount={hand.length}
        grouped={grouped}
        layout={layout}
        rowWidth={rowWidth}
        rowRef={setRowEl}
        mode={handMode}
        legal={legal}
        selected={drawnIds}
        swapHandId={p.swapHandId}
        giveHandId={giveHandId}
        onGiveHand={(id) => {
          const index = handIndexOf(hand, id);
          if (index >= 0) setTaxPick((cur) => pickGive(cur, "hand", index));
        }}
        onToggleCard={p.onToggleCard}
        onTapStack={(stack) => p.onSetSelection(toggleStack(drawnIds, stack, selectionPool, handIds))}
        onSwapSelectHand={p.onSwapSelectHand}
        arrived={arrivedSet}
        drag={dragApi}
        burst={burst}
        burstOffset={Math.max(0, (rowWidth - layout.contentWidth) / 2)}
      />
    </div>
  ) : null;

  const lowerStyle =
    lowerReserved !== null ? { height: `calc(${lowerReserved}px + env(safe-area-inset-bottom))` } : undefined;

  return (
    <TableSizesProvider value={sizes}>
    <FeltPage
      className={`fixed inset-0 z-10 flex h-dvh min-h-0! overflow-hidden pt-[env(safe-area-inset-top)] ${p.showBackdrop ? "bg-transparent! bg-none!" : ""} ${desktop ? "flex-row" : "flex-col"} ${landscape ? "pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]" : ""}`}
    >
      {/* While a sheet is open everything behind it is inert (no focus, no taps); the sheet
          is a sibling, outside this subtree. On desktop this is the table column: at most 760px
          wide, centred in the space left of the side panel (auto margins). */}
      <div
        data-table-col
        inert={openSheet !== null || p.gameOver === true || profileId !== null}
        className={`flex min-h-0 flex-col ${desktop ? "mx-auto min-w-0 max-w-[760px] flex-1" : "flex-1"}`}
      >
      {!landscape && (
        <TopBar
          roomCode={p.roomCode}
          isPractice={p.isPractice}
          title={p.title} extra={p.extra}
          chatUnread={chatUnread}
          onOpenSheet={(s) => tapSheet(s)}
          layout={p.layout}
        />
      )}

      {/* Table area: everything is sized against this region's height. */}
      <div className={`relative min-h-0 flex-1 has-[[data-trick-list]]:[&_.table-coach]:invisible ${landscape ? "px-1.5 pb-1 pt-1.5" : "px-2.5 pb-2 pt-0.5"}`}>
        {/* Landscape: no bar of its own (the height is too short for one). The room title and the chat and
            menu keys sit in the felt's top corners, above everything else. */}
        {landscape && (
          <TopBar
            roomCode={p.roomCode}
            isPractice={p.isPractice}
            title={p.title} extra={p.extra}
            chatUnread={chatUnread}
            onOpenSheet={(k) => tapSheet(k)}
            layout="landscape"
          />
        )}
        <p
          role="status"
          aria-live="polite"
          className={blockedNote ? "pointer-events-none absolute left-1/2 top-1 z-40 -translate-x-1/2 rounded-full border-[3px] border-ft-ink bg-ft-cream px-3 py-1 text-[13px] font-bold text-ft-ink shadow-[0_3px_0_#0d0624]" : "sr-only"}
        >
          {blockedNote ?? ""}
        </p>
        {view.config.tableTricks && (
          <TrickFlash
            seats={view.seats}
            me={seat}
            nameOf={nameOfSeat}
            opening={(view.phase === "swap" || view.phase === "stupidTax") && (p.isPractice || view.version === view.seats.length)}
          />
        )}
        <FeltSurface skin={p.skin ?? "felt"} landscape={landscape}>

          <div className={`relative ${sizes.feltGrid}`}>
            {placed
              .filter((s) => s.position !== "bottom")
              .map(({ seat: i, position }) => (
                <div key={i} data-seat-slot={i} className={AREA[position as Exclude<SeatPosition, "bottom">]}>
                  <OpponentSeat
                    {...seatProps(i)}
                    taxShithead={tax?.shitheadSeat === i}
                    position={position}
                    nominated={nominated === i}
                    joker={jokerRole(i)}
                    skipped={skipped[i] !== undefined}
                    steal={stealOf(i)}
                    layout={position === "across" ? "horizontal" : "vertical"}
                    reactionPlacement={position === "across" ? "side" : "above"}
                    reactionLean={position === "left" ? "start" : position === "right" ? "end" : "center"}
                  />
                </div>
              ))}

            <div className="self-center justify-self-center [grid-area:centre]">
              {taxWinner && tax ? (
                <TaxTakePanel
                  name={nameOfSeat(tax.shitheadSeat)}
                  faceUp={view.seats[tax.shitheadSeat].faceUp}
                  holeCount={view.seats[tax.shitheadSeat].holeCount}
                  pick={taxPick}
                  onTake={(zone, index) => setTaxPick((cur) => pickTake(cur, zone, index))}
                />
              ) : (
                <TableCentre
                  drawCount={view.drawCount}
                  pile={view.pile}
                  burnedCount={view.burnedCount}
                  burnFlash={p.burnFlash}
                  burn={p.burn}
                  landing={landing}
                  direction={view.direction}
                  config={view.config}
                  drop={dragEnabled ? { setEl: feltDrag.setPile, active: feltDrag.dragging, over: feltDrag.over } : undefined}
                />
              )}
            </div>

            {!landscape && meSlot}
          </div>
        </FeltSurface>
        {/* First-time tips: one balloon at a time, right next to what it is about. Not in the landscape
            layout (the balloons are placed for the phone column); they stay unseen until the phone is upright. */}
        {!landscape && p.railStrip === undefined && (
        <div className="table-coach contents">
        <TableTip
          situation={{
            seated,
            out: isOut,
            phase: view.phase,
            isMyTurn: p.isMyTurn,
            activeSeat: view.activeSeat,
            mySeat: seat,
            lockedSwap: p.myLockedSwap,
            swapHandPicked: p.swapHandId !== null,
            swapFaceUpPicked: p.swapFaceUpId !== null,
            swapsDone: p.swapsDone,
            hand,
            faceUpCount: faceUpCards.length,
            holeCount: mySeatData?.holeCount ?? 0,
            playableCardIds: legal.playableCardIds,
            canPickUp: legal.canPickUp,
            allowAnyCard: legal.allowAnyCard,
            canExtraDraw: legal.canExtraDraw,
            handTools: showControls,
            swipeLayout: !desktop && touchDevice,
            lastEvents: p.lastEvents?.events,
            config: view.config,
            interrupt: view.interrupt !== null || p.burn != null || p.stickerShowing === true,
            stupidTax: view.stupidTax,
          }}
          blocked={{ sheetOpen: openSheet !== null, popupNeedsYou, showdown: p.showdown === true, gameOver: p.gameOver === true }}
        />
        </div>
        )}
        {p.moments}
        {p.railLayer}
        {p.popup}
      </div>

      {/*
        Lower part. Height budget with a hand: status line 32 + action bar 44 + gap 2 + hand
        row 118 (20px headroom for the lifted card, 90px cards, 8px for shadow and the scroll
        indicator) = 196, plus 12px bottom padding and the safe-area inset = 208 + inset, the
        height Task 4 sized the table against (220 + inset for the host in the swap phase,
        whose status strip is 44px tall to hold "Start anyway"). Without a hand (playing from the table) the
        hand row goes; when you are out (or watching) only the status line stays, and a
        seated player who is out keeps the emote picker at its right end (their own reaction
        already shows on their avatar).
      */}
      <div
        data-tip-dock
        inert={p.showdown === true}
        style={lowerStyle}
        className={
          landscape
            ? "flex shrink-0 items-end gap-1.5 px-2 pb-[calc(4px+env(safe-area-inset-bottom))]"
            : "flex shrink-0 flex-col pb-[calc(12px+env(safe-area-inset-bottom))]"
        }
      >
        {landscape ? (
          <>
            {meSlot}
            <div className="flex min-w-0 flex-1 items-end self-stretch">{handEl}</div>
            {/* The status line over the keys, at the right end: the thumb's side. */}
            <div className={`flex ${sizes.keysCol} flex-none flex-col justify-end`}>
              {statusEl}
              {controlsEl}
            </div>
            {pickedUpNote}
          </>
        ) : (
          <>
            {statusEl}
            {showControls ? (
              // The hand module (DEV: hand module): the action bar and the hand in one rounded panel; the
              // gold cue sits on it when the hand is where you act. An empty hand leaves a quiet hint.
              <HandModule cue={cue.zone === "hand"}>
                {/* 4px of side room on top of the bar's own padding, so the keys never touch the module's edge. */}
                <div data-module-keys className="px-1">{controlsEl}</div>
                {/* Always mounted, so the text change is announced. */}
                {pickedUpNote}
                {showJump && <JumpBar targets={targets} step={layout.step} scroller={rowEl} />}
                {handEl ?? (tax === null ? <EmptyHand zone={mySeatData && mySeatData.faceUp.length > 0 ? "faceUp" : "hole"} /> : null)}
              </HandModule>
            ) : (
              <>
                {controlsEl}
                {pickedUpNote}
                {showJump && <JumpBar targets={targets} step={layout.step} scroller={rowEl} />}
                {handEl}
              </>
            )}
          </>
        )}
      </div>
      </div>

      {desktop && (
        <SidePanel
          tab={panelTab}
          onTab={setPanelTab}
          chatLabel={chatLabel}
          chatUnread={chatUnread}
          chat={p.feed}
          rules={<FeltRulesSheet config={view.config} />}
          inert={openSheet !== null || p.gameOver === true || profileId !== null}
          collapsed={panelCollapsed}
          onCollapsedChange={setPanelCollapsed}
          onMenu={() => tapSheet("menu")}
        />
      )}

      {landscape && <RotateNotice />}

      {feltDrag.dragging && draggedCards.length > 0 && <DragCard cards={draggedCards} setEl={feltDrag.setGhost} />}

      {/* Card flight: ghosts of played cards on their way to the pile (no taps, no layout). */}
      <CardFlights controller={flights} />

      {profileId !== null && p.loadProfile && (
        <PlayerProfilePopup
          key={profileId}
          playerId={profileId}
          player={playerFor(players, profileId)}
          load={p.loadProfile}
          desktop={desktop}
          landscape={landscape}
          onClose={() => setProfileId(null)}
        />
      )}

      {openSheet && (
        <Sheet
          title={openSheet === "chat" ? chatLabel : openSheet === "rules" ? "Rules" : "Menu"}
          contentKey={openSheet}
          desktop={desktop}
          landscape={landscape}
          onClose={() => openSheetAs(null)}
          cue={
            <SheetCue
              text={status}
              yourTurn={view.phase === "turn" && p.isMyTurn && !isOut}
              pill={
                showControls && windowPillShown(view, legal) ? (
                  <WindowPills view={view} legal={legal} serverNow={p.serverNow} send={p.send} />
                ) : undefined
              }
            />
          }
        >
          {openSheet === "chat" && <div className="flex h-[55dvh] flex-col">{p.feed}</div>}
          {openSheet === "rules" && <FeltRulesSheet config={view.config} />}
          {openSheet === "menu" && (
            <MenuSheet
              isPractice={p.isPractice}
              roomCode={p.roomCode}
              onRules={() => {
                // On desktop the Rules entry closes the menu and selects the panel's Rules tab.
                if (desktop) setOpenSheet(null);
                openSheetAs("rules");
              }}
              onPlayAgain={view.phase === "finished" ? p.onPlayAgain : undefined}
              onQuit={p.onQuit}
              tableSkin={p.skinPicker}
              extra={p.menuExtra}
            />
          )}
        </Sheet>
      )}
    </FeltPage>
    </TableSizesProvider>
  );
}
