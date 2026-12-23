"use client";

import { REMOVED_PLAYER_NAME, playerNameOrRemoved } from "@/lib/game/removedPlayer";
import { useState, useEffect, useRef, useCallback, useMemo, type ReactNode } from "react";
import type { GameData } from "@/lib/game/useGame";
import type { GameEvent, Card } from "@/engine/types";
import type { GameView } from "@/engine";
import { isHoldingView, pickDisplayView } from "@/components/table/moments/heldView";
import { BurnAnnouncer, type BurnCentre } from "@/components/table/moments/BurnOverlay";
import {
  BURN_AWAY_AT_MS,
  BURN_MOMENT_MS,
  burnMoment,
  burnTagText,
  burnWhoText,
  preBurnView,
  type BurnMoment,
} from "@/components/table/moments/burnMoment";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { TableSkinPicker } from "@/components/ui/TableSkinPicker";
import { useTableSkin } from "@/lib/table/skinStore";
import { effectiveSkin, type TableSkinId } from "@/lib/table/skins";
import TableStage from "@/components/table/TableStage";
import { TooManyPlayers } from "@/components/table/TooManyPlayers";
import { LANDSCAPE_QUERY, fitsTable, tableLayoutFor, type TableLayout } from "@/components/table/tableLayout";
import { nextSelection, pruneSelection } from "@/components/table/cardRules";
import { FeltPage } from "@/components/ui/FeltPage";
import { createChatDraft } from "@/components/table/chat/chatDraft";
import FeltChatFeed from "@/components/table/chat/FeltChatFeed";
import FeltPlayLog from "@/components/table/chat/FeltPlayLog";
import { createPlayLog, startsNewGame, usePlayLog } from "@/components/table/chat/playLog";
import { useRoomChat } from "@/lib/chat/useRoomChat";
import { useRailChat } from "@/lib/chat/useRailChat";
import { setRailChatPref, useRailChatPref } from "@/lib/chat/railChatPref";
import { useRailWatchers } from "@/lib/rail/useRailWatchers";
import { railMenuHint, type RailAudience } from "@/lib/rail/lobbyNotice";
import { ChatRailTabs, RailChatHint, type ChatRailTab } from "@/components/rail/RailChatSheet";
import { RailOverlay } from "@/components/rail/RailOverlay";
import { FeltSwitch } from "@/components/ui/FeltSwitch";
import type { FeedLogLine } from "@/components/table/chat/feedItems";
import { EMOTES, emoteUrl, pickVariant, type EmoteKey } from "@/lib/chat/emotes";
import { useBotEmotes } from "@/lib/game/useBotEmotes";
import type { BotEmote } from "@/lib/game/botEmotes";
import { EmoteButton } from "@/components/table/EmoteButton";
import { MomentsAnnouncer, MomentsLayer, type FeltMomentsProps } from "@/components/table/moments/Moments";
import { actInterruptKey } from "@/components/table/popups/interruptState";
import { useSeries } from "@/lib/game/useSeries";
import { GameOver } from "@/components/table/GameOver";
import { Confetti } from "@/components/table/moments/ConfettiOverlay";
import { wonNow } from "@/components/table/moments/confetti";
import { lostNow, shouldWarmReveal } from "@/components/table/moments/lost";
import { exitBatchIsNew, exitInBatch, myExitInBatch, partyNow, shouldWarmParty, showdownParty } from "@/components/table/moments/party";
import { NO_PENDING, exitStep, type ExitLists, type ExitPending } from "@/components/table/moments/exitPairing";
import { HELD_EVENTS_TIMEOUT_MS } from "@/lib/game/heldEvents";
import { Showdown, ShowdownAnnouncer, type ShowdownView } from "@/components/table/moments/ShowdownOverlay";
import {
  SHOWDOWN_PAYOFF_MS,
  SHOWDOWN_SUSPENSE_MS,
  flipOutcome,
  flipWasLastCard,
  isLastCardFlip,
  showdownResult,
  type MysteryOutcome,
} from "@/components/table/moments/showdown";
import { placeSeats } from "@/components/table/seatLayout";
import {
  armAudioUnlock,
  armMomentWarmup,
  playMomentSound,
  playMenuClick,
  playTaps,
  playPartyBlower,
  playShitheadReveal,
  stopAllSound,
  stopCricket,
  stopNominate,
  warmPartyBlower,
  warmShitheadReveal,
} from "@/lib/game/sound";
import { cricketDelayMs, pickBatchSound, tapCount, type BatchSoundId } from "@/lib/game/momentSounds";
import { nominatedSeat } from "@/lib/game/nomination";
import { useSound, useSoundGroup } from "@/lib/game/soundPref";
import { useCleanCopy } from "@/lib/copy/useCleanCopy";
import { haptic } from "@/lib/native/native";
import { misplayToast } from "@/components/table/moments/eatCopy";
import { InterruptAnnouncer, InterruptPopup } from "@/components/table/popups/InterruptPopup";
import { actionCalloutFor } from "@/lib/game/actionCallout";
import { eventLineFor } from "@/lib/game/eventLog";
import { SEAT_REACTION_MS } from "@/lib/game/seatReaction";
import { lastShithead, mascotHolder, withMascot } from "@/lib/avatars";
import { fetchPlayerCard } from "@/lib/game/playerCardClient";
import { rulesetOf } from "@/lib/analytics/helpers";
import { useRecordPlayActivity } from "@/lib/activity/useRecordPlayActivity";
import { useTrackGameFinished } from "@/lib/analytics/useTrackGameFinished";

export interface GameTableViewProps {
  game: GameData;                 // view/seat/legal/send/resolving/lastError/serverNow
  lastEvents: { events: GameEvent[]; seq: number };
  players?: PlayerInfo[];         // { profile_id; display_name; avatar }
  roomId: string;                 // used for the chat and the game-over screen
  gameId?: string;                // needed for force-start API call (host swap phase)
  hostId?: string;
  currentUserId?: string;
  roomCode?: string;              // shown in the menu; practice passes none
  disableChat?: boolean;          // practice hides the Supabase-backed chat
  onPlayAgain?: () => void;       // when set, the game-over screen shows a local "New game" (practice)
  onQuit?: () => void;            // when set, the game-over screen shows a local "Quit" (practice)
  previousHolderId?: string | null; // loser of the previous round: wears the mascot until this round names a new one
  onFinished?: (loserId: string) => void; // fires once when this game finishes, with the loser's profile id
  seriesOn?: boolean;             // the room plays a SHIT series (DEV-541): the game-over screen shows the letters
  onBackToLobby?: () => void;     // live game-over "Back to lobby" (the room container shows its lobby)
  /** The journey (DEV-594): an image drawn dimmed behind the table; sizes and layout are untouched. */
  backdrop?: string;
  /** A boss level's own table skin (DEV-1009): it beats the player's pick; the picker shows disabled. */
  forcedSkin?: TableSkinId;
  /** The top bar title (the journey names its level; practice and rooms use their own). */
  tableTitle?: string;
  tableExtra?: ReactNode;
  /** Single-game Story results save at exit and reveal after the last animation. */
  finishOnExit?: boolean;
  renderGameOver?: (ctx: { finishedOrder: readonly string[]; players: PlayerInfo[]; revealed: boolean }) => ReactNode;
  /** Journey games report their own events, so they are not counted as practice games finished. */
  trackFinish?: boolean;
  /** Counts a finished game of a signed-in player per day (DEV-677): practice and journey only. */
  activityMode?: "practice" | "journey";
  /**
   * League spectating (the rail): a read-only table for someone who is not seated. No chat channel, no
   * emotes, no first-time tips, no profile cards, no hand and no action bar; `railStrip` takes the
   * action bar's place. Pair it with `seat: null` and an empty `legal` (see `useRailGame`). Seated play
   * never passes it, so nothing changes there.
   */
  railStrip?: ReactNode;
  /** The room id the rail chat runs on, for a spectator (the member-gated rail payload carries it). */
  railRoomId?: string;
  /**
   * This seated player's room is a league room whose host left watching on: the table shows "N watching"
   * and, if this device turned it on, the Rail tab in the chat sheet. Off for practice and plain rooms.
   */
  leagueRail?: boolean;
  /** Who can watch a league table (members, or members and signed-in players): the menu's words. */
  railAudience?: RailAudience;
  /**
   * A spectator who is not a league member (a guest on a public league's rail): their rail chat
   * messages carry the "Guest" badge for everyone else. Display only; the server decides who may chat.
   */
  railGuest?: boolean;
}

const NO_RAIL_LOG: FeedLogLine[] = [];

export default function GameTableView({ game, lastEvents, players = [], roomId, gameId = "", hostId = "", currentUserId = "", roomCode, disableChat = false, onPlayAgain, onQuit, previousHolderId = null, onFinished, onBackToLobby, seriesOn = false, backdrop, forcedSkin, tableTitle, tableExtra, finishOnExit, renderGameOver, trackFinish = true, activityMode, railStrip, railRoomId = "", leagueRail = false, railAudience = "members", railGuest = false }: GameTableViewProps) {
  const rail = railStrip !== undefined;
  const ownSkin = useTableSkin();
  const shownSkin = effectiveSkin(forcedSkin ?? null, ownSkin.skin);
  const skinPicker = ownSkin.signedIn ? (
    <TableSkinPicker skin={ownSkin.skin} owned={ownSkin.owned} forced={forcedSkin !== undefined} failed={ownSkin.failed} onPick={(id) => void ownSkin.pick(id)} />
  ) : undefined;
  // A rail table has no chat channel (the play log fills the feed), like practice, but is not practice.
  const chatOff = disableChat || rail;
  const { view, seat, legal, send, resolving, lastError, serverNow, hold } = game;

  // The mascot goes to whoever lost the previous round, and moves to this round's loser the
  // moment the game finishes. Display only: the real `players` stay untouched (chat identity,
  // names) and only what is drawn reads `shownPlayers`.
  const holderId = mascotHolder({
    phase: view?.phase ?? "",
    finishedOrder: view?.finishedOrder,
    previousHolderId,
  });
  const shownPlayers = useMemo(() => withMascot(players, holderId), [players, holderId]);
  // SHIT series letters for the game-over screen (DEV-541); fetched once this game is finished.
  const series = useSeries(roomId, gameId, seriesOn && view?.phase === "finished");

  // Tell the parent who lost, once per finished game. The ref re-arms when the phase leaves
  // "finished" (a new round), so re-renders and view refetches of the same finish do nothing.
  const onFinishedRef = useRef(onFinished);
  useEffect(() => {
    onFinishedRef.current = onFinished;
  }, [onFinished]);
  const reportedFinishRef = useRef(false);
  const finishedPhase = view?.phase === "finished";
  const loserId = finishedPhase ? lastShithead(view?.finishedOrder) : null;
  useEffect(() => {
    if (!finishedPhase) {
      reportedFinishRef.current = false;
      return;
    }
    if (loserId && !reportedFinishRef.current) {
      reportedFinishRef.current = true;
      onFinishedRef.current?.(loserId);
    }
  }, [finishedPhase, loserId]);

  // Card selection (turn phase multi-select same rank). The stored list may hold ids that
  // have since left your hand / face-up cards (played, burned, stolen); every reader uses the
  // pruned list derived below, so a card that left never stays selected.
  const [rawSelected, setSelected] = useState<string[]>([]);
  // The unsent chat text (a store whose only subscriber is the feed): typing re-renders only the chat.
  const [chatDraft] = useState(createChatDraft);
  const mySeatForPool = view && seat !== null ? view.seats[seat] : undefined;
  const selectionPool = useMemo(
    () => [...(mySeatForPool?.hand ?? []), ...(mySeatForPool?.faceUp ?? [])],
    [mySeatForPool],
  );
  const selected = useMemo(() => pruneSelection(rawSelected, selectionPool), [rawSelected, selectionPool]);

  // Swap phase UI state
  const [swapHandId, setSwapHandId] = useState<string | null>(null);
  const [swapFaceUpId, setSwapFaceUpId] = useState<string | null>(null);
  const [swapsDone, setSwapsDone] = useState(0);
  const swapInFlight = useRef(false);

  // The short "Played 2 cards!" toast
  const [ticker, setTicker] = useState<{ text: string; key: number } | null>(null);
  const tickerCounterRef = useRef(0);
  const tickerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The transient moment state. Each piece is set while rendering the batch of events that
  // causes it (see "A new batch of events" below) and cleared by its own timer; the `key` is
  // the batch number plus one, so a repeat of the same moment restarts its animation.
  const [burnKey, setBurnKey] = useState<number | null>(null); // the pile just burned
  const burnFlash = burnKey !== null;
  const [eatBanner, setEatBanner] = useState<{ key: number; misplay: boolean } | null>(null);
  const [actionCallout, setActionCallout] =
    useState<{ text: string; accent: string; big: boolean; key: number } | null>(null);
  // Blind-flip mystery card reveal (so you see what you flipped before it burns/eats)
  const [mysteryReveal, setMysteryReveal] =
    useState<{ card: Card; who: string; outcome: MysteryOutcome; key: number } | null>(null);
  // "SHITHEAD!" balloon over the avatar of a player who drops to their last card
  const [shithead, setShithead] = useState<{ seat: number; key: number } | null>(null);
  const [reactedSeq, setReactedSeq] = useState<number | null>(null);

  // The table is a phone column or a desktop table with a side panel; one stage is mounted.
  // First render is client-side (the table needs a loaded view), so matchMedia is available synchronously.
  const tableLayout = useTableLayout();
  const isDesktop = tableLayout === "desktop";
  const viewLoaded = !!view;
  // Reports game_finished once per finished game for this viewer (anonymous, see lib/analytics).
  useTrackGameFinished({ view: trackFinish ? view : null, practice: disableChat === true });
  const exited = Boolean(finishOnExit && view?.finishedOrder.includes(currentUserId));
  useRecordPlayActivity({ view, mode: activityMode ?? null, exited });

  // The winner's confetti: fires on the render where the finished list goes
  // from empty to starting with you. The previous list is kept in state and compared during
  // render; the first loaded view only records it (so a reload after winning stays quiet), and
  // a new round (full list to empty) just re-arms it. `id` restarts the animation each time.
  const finishedOrder = view?.finishedOrder ?? null;
  const finishKey = finishedOrder ? finishedOrder.join(",") : null;
  const [finishSeen, setFinishSeen] = useState<{ key: string; list: readonly string[] } | null>(null);
  const [confetti, setConfetti] = useState<{ id: number } | null>(null);

  // The still sticker under reduced motion: "Winner!" for a first-out win, none after a showdown
  // (its own stamp already says "You're out!").
  const [confettiLabel, setConfettiLabel] = useState<string | null>("Winner!");
  // One celebration (confetti) per round, whichever path fires it: the first-out win below or a
  // showdown pay-off. Cleared when the finished list goes from full to empty (a new round).
  const [celebrated, setCelebrated] = useState(false);
  const celebratedRef = useRef(false);
  useEffect(() => {
    celebratedRef.current = celebrated;
  });
  /** Starts the confetti once per round. Call from timers or render. */
  const celebrate = useCallback(() => {
    if (celebratedRef.current) return;
    celebratedRef.current = true;
    setCelebrated(true);
    setConfettiLabel(null);
    setConfetti((prev) => ({ id: (prev?.id ?? 0) + 1 }));
  }, []);

  // The last mystery card showdown: a flip of someone's very last face-down
  // card gets a 2.5s build-up and a pay-off. It is decided on the render where the event batch
  // arrives (state from props, like the confetti below) and only ever shown, never sent: the
  // server has already resolved the flip. `showdownSeen` makes each batch count once (a stale
  // view arriving twice, a reload: it is re-armed when the view first loads),
  // `showdownDone` lists the seats that already had theirs
  // this round (a repeated broadcast), and `ownLastFlip` is your own flip, read from your seat
  // before it is sent. A new round (GAME_STARTED, or the finished list emptying) clears the list.
  // A showdown is skipped when the game-over screen was already up before its batch arrived.
  // `held` is the view as it was just before the batch that carried the flip: the live view already
  // shows the outcome (the server resolved it), so the table draws `held` during the build-up
  // (`pickDisplayView`) and the live view from the pay-off on. Null when there was no earlier view.
  const [showdown, setShowdown] = useState<
    (ShowdownView & { key: number; mine: boolean; party: boolean; winner: boolean; held: GameView | null }) | null
  >(null);
  // The last view drawn while no showdown held anything: what `held` is taken from.
  const [calmView, setCalmView] = useState<GameView | null>(null);
  // The game holds while a showdown plays, from the flip to the end of the reveal (practice: bots
  // wait and deadlines move back; live has no `hold`). The table's controls go inert meanwhile.
  // The burn moment (DEV-556) holds the game the same way: the live view already shows the burned pile
  // and the new turn, so for BURN_MOMENT_MS the table draws the pile as it burned (`held`) with the causing
  // cards ringed. One moment at a time: a last-card showdown wins (it cancels a burn moment and no burn
  // moment starts during one). `held` is the view before the batch with the played cards put on the pile.
  const [burn, setBurn] = useState<(BurnCentre & { moment: BurnMoment; held: GameView }) | null>(null);
  const showdownRunning = showdown !== null || burn !== null;
  useEffect(() => {
    hold?.(showdownRunning);
  }, [hold, showdownRunning]);
  const [showdownSeen, setShowdownSeen] = useState(lastEvents.seq);
  const [showdownDone, setShowdownDone] = useState<number[]>([]);
  // Players who went out through a last-card showdown whose result is "out" this round (running
  // or finished): only their own exit is left to the pay-off's sound and confetti.
  const [showdownOutIds, setShowdownOutIds] = useState<string[]>([]);
  const [ownLastFlip, setOwnLastFlip] = useState(false);
  const [viewWas, setViewWas] = useState(false);
  const [finishedWas, setFinishedWas] = useState(false);
  const finishedNow = view?.phase === "finished";
  if (finishedNow !== finishedWas) setFinishedWas(finishedNow);
  if (viewLoaded !== viewWas) {
    setViewWas(viewLoaded);
    if (viewLoaded) setShowdownSeen(lastEvents.seq);
    if (ownLastFlip) setOwnLastFlip(false);
  }
  let outIds: readonly string[] = showdownOutIds;
  // True when this very batch started a showdown: its own pay-off replaces the stickers below.
  let showdownStartedNow = false;
  if (viewLoaded && viewWas && lastEvents.seq !== showdownSeen) {
    setShowdownSeen(lastEvents.seq);
    const evs = lastEvents.events;
    const newGame = evs.some((e) => e.type === "GAME_STARTED");
    const done = newGame ? [] : showdownDone;
    if (done !== showdownDone) setShowdownDone(done);
    if (newGame && showdownOutIds.length > 0) {
      outIds = [];
      setShowdownOutIds([]);
    }
    const failFlip = evs.find(
      (e): e is Extract<GameEvent, { type: "BLIND_FLIP_FAILED" }> => e.type === "BLIND_FLIP_FAILED",
    );
    const blindPlay = evs.find(
      (e): e is Extract<GameEvent, { type: "PLAYED" }> => e.type === "PLAYED" && e.blind === true,
    );
    if (view && (failFlip || blindPlay)) {
      const flipSeat = failFlip ? failFlip.seat : blindPlay!.seat;
      const outcome = flipOutcome(evs, flipSeat);
      const sv = view.seats[flipSeat];
      const mine = flipSeat === seat;
      // Your own flip is read from your seat before sending; both ways a played or burned flip
      // only counts when the flipper went out (a last joker you eat does not).
      const wentOut = evs.some((e) => e.type === "PLAYER_OUT" && e.seat === flipSeat);
      const last =
        mine && ownLastFlip
          ? outcome === "eaten" || wentOut
          : flipWasLastCard({
              outcome,
              wentOut,
              seat: sv ? { handCount: sv.handCount, faceUpCount: sv.faceUp.length, holeCount: sv.holeCount } : undefined,
            });
      if (mine) setOwnLastFlip(false);
      if (last && !done.includes(flipSeat)) {
        setShowdownDone([...done, flipSeat]);
        if (!finishedWas) {
          showdownStartedNow = true;
          if (burn) setBurn(null); // a showdown wins over a burn moment
          const result = showdownResult(outcome);
          if (result === "out" && sv?.playerId) {
            outIds = [...outIds, sv.playerId];
            setShowdownOutIds(outIds as string[]);
          }
          setShowdown({
            key: lastEvents.seq,
            mine,
            party: showdownParty({ result, mine }),
            winner: evs.some((e) => e.type === "PLAYER_OUT" && e.seat === flipSeat && e.position === 1),
            who: mine ? "you" : (players.find((p) => p.profile_id === sv?.playerId)?.display_name ?? REMOVED_PLAYER_NAME),
            card: failFlip ? failFlip.card : blindPlay!.cards[0],
            result,
            position: placeSeats(view.seats.length, seat).find((s) => s.seat === flipSeat)?.position ?? "bottom",
            phase: "suspense",
            held: calmView && calmView !== view ? calmView : null,
          });
        }
      }
    }
  }
  if (view && !showdown && !showdownStartedNow && view !== calmView) setCalmView(view);
  // Suspense, then pay-off, then gone. Only schedules; the state is set from the timers.
  const showdownKey = showdown?.key ?? null;
  const showdownCelebrate = showdown ? showdown.mine && showdown.result === "out" : false;
  const showdownCelebrateRef = useRef(false);
  useEffect(() => {
    showdownCelebrateRef.current = showdownCelebrate;
  });
  useEffect(() => {
    if (showdownKey === null) return;
    const toPayoff = setTimeout(() => {
      setShowdown((prev) => (prev?.key === showdownKey ? { ...prev, phase: "payoff" } : prev));
      if (showdownCelebrateRef.current) celebrate();
    }, SHOWDOWN_SUSPENSE_MS);
    const end = setTimeout(
      () => setShowdown((prev) => (prev?.key === showdownKey ? null : prev)),
      SHOWDOWN_SUSPENSE_MS + SHOWDOWN_PAYOFF_MS,
    );
    return () => {
      clearTimeout(toPayoff);
      clearTimeout(end);
    };
  }, [showdownKey, celebrate]);
  // The burn moment: highlight, then the burn-away over its last BURN_AWAY_MS, then gone. Only schedules.
  const burnKey2 = burn?.key ?? null;
  useEffect(() => {
    if (burnKey2 === null) return;
    const toBurning = setTimeout(
      () => setBurn((prev) => (prev?.key === burnKey2 ? { ...prev, phase: "burning" } : prev)),
      BURN_AWAY_AT_MS,
    );
    const end = setTimeout(() => setBurn((prev) => (prev?.key === burnKey2 ? null : prev)), BURN_MOMENT_MS);
    return () => {
      clearTimeout(toBurning);
      clearTimeout(end);
    };
  }, [burnKey2]);
  // Browsers only start audio after a tap: arm the unlock while the table is up.
  useEffect(() => armAudioUnlock(), []);
  // Leaving the table (unmount) stops any sound still scheduled.
  useEffect(() => () => stopAllSound(), []);
  // The six moment sound files are fetched one after another once audio is unlocked (Sound on).
  useEffect(() => armMomentWarmup(), []);

  // The batch sound (boom, faaah, wow, swiper, nominate, correct, duck): chosen while rendering the batch of events, in
  // the same pass and from the same state as the sticker it belongs to (see "A new batch of
  // events" below), so the sound starts in the frame the sticker appears. At most one per batch.
  const [batchSound, setBatchSound] = useState<{ key: number; id: BatchSoundId } | null>(
    null,
  );
  useEffect(() => {
    if (batchSound) {
      playMomentSound(batchSound.id);
    }
  }, [batchSound]);

  // The card tap: a light base layer under every card that lands on the pile (one per PLAYED
  // event, `tapCount`), on every device. It is set in the same pass as the stickers, so it
  // lands with the card, and it takes no part in the one-sound-per-batch choice above.
  const [tapPlay, setTapPlay] = useState<{ key: number; count: number } | null>(null);
  useEffect(() => {
    if (tapPlay) playTaps(tapPlay.count);
  }, [tapPlay]);

  // The nominate sound ends at once (a short fade) when the nominated player answers or eats,
  // i.e. when `nominatedSeat` goes back to null (or the table closes).
  const nominated = view ? nominatedSeat(view) : null;
  useEffect(() => {
    if (nominated === null) return;
    return () => stopNominate();
  }, [nominated]);

  // The cricket: when my own turn clock reaches 5 s left, once per turn, on my device only
  // (other players hear nothing for someone else's clock). The moment comes from the same deadline and server clock as the seat timer; a turn
  // that starts (or is joined by a reload) with 5 s or less left never plays it. It only belongs
  // to the plain turn phase (the interrupt pop-ups have their own countdown, the swap phase and
  // stupid tax are not turns), and it fades out as soon as the turn ends for any reason.
  const serverNowRef = useRef(serverNow);
  useEffect(() => {
    serverNowRef.current = serverNow;
  });
  const clockPhaseIsTurn = view?.phase === "turn";
  const clockDeadline = view?.turnDeadline ?? 0;
  const clockTurnMs = view?.config.timers.turnMs ?? 0;
  const clockSeat = view?.activeSeat ?? -1;
  const clockMine = seat !== null && clockSeat === seat;
  useEffect(() => {
    if (!clockPhaseIsTurn) return;
    const delay = cricketDelayMs({
      deadline: clockDeadline,
      turnMs: clockTurnMs,
      nowMs: serverNowRef.current(),
      mine: clockMine,
    });
    if (delay === null) return;
    const id = setTimeout(() => playMomentSound("cricket"), delay);
    return () => {
      clearTimeout(id);
      stopCricket();
    };
  }, [clockPhaseIsTurn, clockDeadline, clockTurnMs, clockSeat, clockMine]);

  // The turn-start beep (DEV-833): once per turn, on my device only, when the turn becomes mine in
  // the plain turn phase. `beepedTurnRef` keeps the deadline of the turn that already beeped, so a
  // re-render or a view refetch of the same turn is silent; a new turn has a new deadline.
  const beepedTurnRef = useRef<number | null>(null);
  useEffect(() => {
    if (!clockPhaseIsTurn || !clockMine || !(clockDeadline > 0)) return;
    if (beepedTurnRef.current === clockDeadline) return;
    beepedTurnRef.current = clockDeadline;
    playMomentSound("turnStart");
  }, [clockPhaseIsTurn, clockMine, clockDeadline]);

  // The shithead reveal sound: the loser's counterpart of the winner's confetti. `lost` is set
  // while rendering, on the transition where the game finishes with me last (below, `lostNow`);
  // the sound plays once the loss is visible, i.e. when the game-over screen is up, which waits
  // for a running showdown. `revealedRef` remembers which loss already played.
  const [soundOn] = useSound();
  const cleanCopy = useCleanCopy();
  const [remindersOn] = useSoundGroup("reminders");
  const viewVersion = view?.version ?? -1;
  const [lost, setLost] = useState<{ id: number; dropped?: boolean } | null>(null);
  const revealedRef = useRef(0);
  const gameOverUp = view?.phase === "finished" && !showdown;
  const lostId = lost && !lost.dropped ? lost.id : 0;
  useEffect(() => {
    if (lostId === 0 || !gameOverUp || revealedRef.current === lostId) return;
    revealedRef.current = lostId;
    playShitheadReveal();
  }, [lostId, gameOverUp]);
  // Fetch the file as soon as I am one of the last two players in (a no-op with Sound off).
  const warmMyId = view && seat !== null ? (view.seats[seat]?.playerId ?? null) : null;
  const warmReveal =
    view?.phase !== "finished" &&
    shouldWarmReveal({ finished: view?.finishedOrder ?? [], myId: warmMyId, playerCount: view?.seats.length ?? 0 });
  // Re-asked when Sound or the Reminders switch is turned on mid-game and on every new view
  // (warming is a no-op while the file is fetched or on its way, and retries after a failed fetch).
  useEffect(() => {
    if (warmReveal && soundOn && remindersOn) warmShitheadReveal();
  }, [warmReveal, soundOn, remindersOn, viewVersion]);

  // The party blower ("birthday horn"): set while rendering, on the transition where I am added
  // to the finishing order in any place but last (`partyNow`; the winner hears it together with
  // the confetti, nobody hears it for someone else's exit), unless my exit is my own last-card
  // showdown (that plays it at the pay-off, in `Showdown`). `blownRef` remembers which exit already
  // played, so it is once per event.
  const [wentOut, setWentOut] = useState<{ id: number; winner: boolean } | null>(null);
  const blownRef = useRef(0);
  const wentOutId = wentOut?.id ?? 0;
  const wentOutWinner = wentOut?.winner ?? false;
  useEffect(() => {
    if (wentOutId === 0 || blownRef.current === wentOutId) return;
    blownRef.current = wentOutId;
    playPartyBlower(0, wentOutWinner);
    haptic("success"); // native app only: a no-op on the web
  }, [wentOutId, wentOutWinner]);
  // Fetch the file when MY seat is close to going out (no hand, at most three table cards); a
  // no-op with Sound off.
  const warmParty = shouldWarmParty({
    seats: (view?.seats ?? []).map((s) => ({
      playerId: s.playerId,
      handCount: s.handCount,
      faceUpCount: s.faceUp.length,
      holeCount: s.holeCount,
    })),
    finished: view?.finishedOrder ?? [],
    myId: warmMyId,
    playing: !!view && view.phase !== "swap" && view.phase !== "finished",
    drawCount: view?.drawCount,
  });
  useEffect(() => {
    if (warmParty && soundOn && remindersOn) warmPartyBlower();
  }, [warmParty, soundOn, remindersOn, viewVersion]);

  // Set below when this render's finish-list change plays the party blower or the shithead reveal.
  // An exit has two halves: the change of the finishing list (from the view) and the batch that
  // explains it (a PLAYER_OUT / GAME_FINISHED in the events). In live games they normally land in
  // the same render (see useGame), but a deadline-driven exit, a slow refetch or a failed one can
  // split them. `exitStep` pairs the halves inside HELD_EVENTS_TIMEOUT_MS and decides ONCE per exit;
  // the confetti, the party blower and the shithead reveal all follow that one decision. A view
  // that changed alone, with no batch within the window (a refetch after a long absence), decides
  // nothing and stays silent.
  // Only a batch that is still news counts as an exit half: one that arrives after the view already
  // showed its exit (later than the window) must not wait for a list change or mute its own sound.
  const exitBatchNow =
    lastEvents.seq !== reactedSeq &&
    exitInBatch(lastEvents.events) &&
    exitBatchIsNew(lastEvents.events, finishSeen?.list ?? [], view?.seats.map((s) => s.playerId) ?? []);
  const [exitPending, setExitPending] = useState<ExitPending>(NO_PENDING);
  useEffect(() => {
    if (exitPending === NO_PENDING) return;
    const t = setTimeout(() => setExitPending(NO_PENDING), HELD_EVENTS_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [exitPending]);
  let partyThisRender = false;
  let lostThisRender = false;
  let listChange: ExitLists | null = null;
  let pendingNow = exitPending;
  if (finishedOrder && finishKey !== null && finishSeen?.key !== finishKey) {
    setFinishSeen({ key: finishKey, list: finishedOrder });
    if (finishSeen && finishSeen.list.length > 0 && finishedOrder.length === 0) {
      // New round: the latch and the per-seat showdown list start fresh.
      setCelebrated(false);
      setShowdownDone([]);
      if (showdownOutIds.length > 0) setShowdownOutIds([]);
      if (ownLastFlip) setOwnLastFlip(false);
      pendingNow = NO_PENDING;
      // A loss whose reveal never played (the round changed first) must not play later.
      if (lost && !lost.dropped) setLost({ id: lost.id, dropped: true });
    } else if (finishSeen) {
      listChange = { prev: finishSeen.list, finished: finishedOrder };
    }
  }
  const exitStepResult = exitStep(pendingNow, listChange, exitBatchNow);
  if (exitStepResult.next !== exitPending) setExitPending(exitStepResult.next);
  const exitDecided = exitStepResult.decide;
  if (exitDecided) {
    const myId = view && seat !== null ? (view.seats[seat]?.playerId ?? null) : null;
    const playerCount = view?.seats.length ?? 0;
    if (
      !celebrated &&
      !(myId !== null && outIds.includes(myId)) &&
      wonNow({ prevFinished: exitDecided.prev, finished: exitDecided.finished, myId })
    ) {
      // A first-out win on a showdown gets its confetti at the pay-off, so not a second time here.
      setCelebrated(true);
      setConfettiLabel("Winner!");
      setConfetti((prev) => ({ id: (prev?.id ?? 0) + 1 }));
    } else if (lostNow({ prevFinished: exitDecided.prev, finished: exitDecided.finished, myId, playerCount })) {
      // I am the shithead: the reveal sound plays once the game-over screen shows (effect above).
      setLost((prev) => ({ id: (prev?.id ?? 0) + 1 }));
      lostThisRender = true;
    }
    if (
      partyNow({
        prevFinished: exitDecided.prev,
        finished: exitDecided.finished,
        myId,
        playerCount,
        showdownOutIds: outIds,
      })
    ) {
      setWentOut((prev) => ({ id: (prev?.id ?? 0) + 1, winner: exitDecided.finished[0] === myId }));
      partyThisRender = true;
    }
  }
  // An exit batch whose list change has not arrived yet: my party blower may still follow, so
  // this batch plays no batch sound (one sound per batch).
  // Only MY exit can still bring a party blower or reveal; someone else's split exit keeps its wow/boom.
  const exitUndecided =
    exitBatchNow &&
    !exitDecided &&
    myExitInBatch(lastEvents.events, seat, view && seat !== null ? (view.seats[seat]?.playerId ?? null) : null);

  // A new batch of events arrived: start the transient moments it causes. Decided while
  // rendering (state from props, once per batch number, like the showdown above); the timers
  // that clear each moment are the `useExpire` calls below. The batch seen at mount counts too.
  if (reactedSeq !== lastEvents.seq) {
    setReactedSeq(lastEvents.seq);
    const events = lastEvents.events;
    if (events.length > 0) {
      const key = lastEvents.seq + 1;

      // A flip that gets the showdown shows its own pay-off: no mystery sticker, burst or
      // "ate the pile" sticker for it.
      const sd = showdownStartedNow;

      // A burn from a play starts the burn moment (it replaces the Burned! flash; the wow still plays,
      // see pickBatchSound). Not during a showdown, not while another moment runs, and not for the
      // burns burnMoment leaves out (blind flips, a burn that opens a slap window): those keep the flash.
      const burnBefore = calmView && calmView !== view ? calmView : null;
      const burnM = !sd && !showdown && !burn && view ? burnMoment(events, burnBefore) : null;
      if (burnM && burnBefore) {
        const burnerSv = view?.seats[burnM.burnerSeat];
        const burnerName =
          burnM.burnerSeat === seat
            ? "you"
            : (players.find((p) => p.profile_id === burnerSv?.playerId)?.display_name ?? REMOVED_PLAYER_NAME);
        setBurn({
          key,
          phase: "highlight",
          moment: burnM,
          held: preBurnView(burnBefore, events, burnM.burnerSeat),
          highlightIds: burnM.highlightedCardIds,
          tag: burnTagText(burnM),
          who: burnWhoText(burnM, burnerName),
          cause: burnM.cause,
        });
      } else if (!sd && events.some((e) => e.type === "PILE_BURNED")) setBurnKey(key);
      const eat = events.find(
        (e): e is Extract<GameEvent, { type: "PICKED_UP" } | { type: "JOKER_EATEN" } | { type: "MISPLAY_EATEN" }> =>
          e.type === "PICKED_UP" || e.type === "JOKER_EATEN" || e.type === "MISPLAY_EATEN",
      );
      let callout: { text: string; accent: string; big: boolean; key: number } | null = null;
      if (eat && !sd) {
        const eaterSeat = eat.type === "JOKER_EATEN" ? eat.victimSeat : eat.seat;
        if (eaterSeat === seat) {
          // The big sticker for the player who actually ate it.
          setEatBanner({ key, misplay: eat.type === "MISPLAY_EATEN" });
        } else {
          // Everyone else gets a small toast; a wrong card says so, with the player's name.
          const name =
            players.find((p) => p.profile_id === view?.seats[eaterSeat]?.playerId)?.display_name ?? REMOVED_PLAYER_NAME;
          callout = {
            text: eat.type === "MISPLAY_EATEN" ? misplayToast(name, cleanCopy) : `${name} ate the pile${cleanCopy ? "" : " 💩"}`,
            accent: "#E8372A",
            big: false,
            key,
          };
        }
      }
      // Action call-outs: big for the receiver, small toast for everyone else.
      // The helper folds in STOLEN/COUNTERED/TAX (all "global" → small for all).
      // (Also no call-out from the flipped card itself during a showdown: it would show and be
      // announced over the build-up.)
      // (A steal's "stolen!" call-out is replaced by the burn moment's Steal! tag and pills.)
      if (view && !sd && !(burnM && events.some((e) => e.type === "TURN_STOLEN"))) {
        const found = actionCalloutFor(events, view);
        if (found) {
          const big = found.targets !== "global" && seat != null && found.targets.includes(seat);
          callout = { text: big ? found.text : found.text.toLowerCase(), accent: found.accent, big, key };
        }
      }
      // The slap penalty (a card dealt for being too slow) gets its own call-out, if nothing else has one.
      const slapEv = events.find((e): e is Extract<GameEvent, { type: "SLAP_PENALTY" }> => e.type === "SLAP_PENALTY");
      // Its sound follows the sticker: no sticker (a showdown, or another call-out is showing), no sound.
      const slapShown = !!slapEv && !sd && !callout;
      if (slapEv && slapShown) {
        const mineSlap = slapEv.seat === seat;
        const name =
          players.find((p) => p.profile_id === view?.seats[slapEv.seat]?.playerId)?.display_name ?? REMOVED_PLAYER_NAME;
        callout = mineSlap
          ? { text: slapEv.noCard ? "TOO SLOW!" : "TOO SLOW! +1 CARD", accent: "#E8372A", big: true, key }
          : { text: `${name} was too slow`, accent: "#E8372A", big: false, key };
      }
      if (callout) setActionCallout(callout);

      // The sound that belongs with the stickers above: one per batch, chosen from the same
      // events and the same `sd` that suppress or show them (see `pickBatchSound`).
      // A valid mystery flip (played or burned) that is not a last-card showdown: its sticker is the
      // one shown, so this is also the flip the correct sound belongs to (`true`: mine).
      const flipFail = events.find((e) => e.type === "BLIND_FLIP_FAILED");
      const flipPlay = events.find((e) => e.type === "PLAYED" && e.blind === true);
      const flipEv = flipFail ?? flipPlay;
      const flipSeat = flipEv && "seat" in flipEv ? flipEv.seat : null;
      const validFlip: boolean | null =
        flipSeat !== null && view && !sd && flipOutcome(events, flipSeat) !== "eaten" ? flipSeat === seat : null;
      const misplayEv = events.find((e): e is Extract<GameEvent, { type: "MISPLAY_EATEN" }> => e.type === "MISPLAY_EATEN");
      const lastCardSeats = view ? lastCardSeatsOf(events, view) : [];
      const batchId = pickBatchSound({
        showdown: sd,
        party: partyThisRender || exitUndecided,
        shithead: lostThisRender,
        misplay: misplayEv ? (misplayEv.seat === seat ? "mine" : "other") : null,
        slap: slapEv && slapShown ? (slapEv.seat === seat ? "mine" : "other") : null,
        // Who took the pile (a pick-up, a joker stand-off eaten, a wrong card eaten): faaah for
        // them, the swiper for everyone else. `eat` is the same event the "ate the pile" sticker uses.
        pickup: eat ? ((eat.type === "JOKER_EATEN" ? eat.victimSeat : eat.seat) === seat ? "mine" : "other") : null,
        jokerThrown: events.some((e) => e.type === "JOKER_THROWN"),
        jokerCountered: events.some((e) => e.type === "JOKER_COUNTERED"),
        burn: events.some((e) => e.type === "PILE_BURNED"),
        // Only once the target is named (the NOMINATED event), never while the Ace player chooses.
        nominate: events.some((e) => e.type === "NOMINATED"),
        // A valid mystery flip outside a showdown: its sticker ("Phew") replaces the burn sticker.
        flip: validFlip === null ? null : validFlip ? "mine" : "other",
        // A mystery card that was not valid, outside a showdown: the duck toy for everyone.
        flipFailed: flipSeat !== null && !sd && flipOutcome(events, flipSeat) === "eaten" ? (flipSeat === seat ? "mine" : "other") : null,
        slapWindow: events.some((e) => e.type === "SLAP_WINDOW_OPENED"),
        turnStolen: events.some((e) => e.type === "TURN_STOLEN"),
        skipped: events.some((e) => e.type === "PLAYERS_SKIPPED"),
        reversed: events.some((e) => e.type === "DIRECTION_REVERSED"),
        timedOut: events.some((e) => e.type === "TURN_TIMED_OUT"),
        tax: events.some((e) => e.type === "TAX_APPLIED"),
        gameStarted: events.some((e) => e.type === "GAME_STARTED"),
        lastCard: lastCardSeats.length > 0,
      });
      if (batchId) setBatchSound({ key, id: batchId });
      // A last-card flip that is a showdown taps at its pay-off instead (`Showdown`), not now.
      // Only when the showdown ends in "out": an "eat" pay-off plays no tap (a last joker the
      // flipper eats has a blind PLAYED too), so that flip taps at once.
      const taps = tapCount(events, {
        deferLastFlip: sd && flipSeat !== null && showdownResult(flipOutcome(events, flipSeat)) === "out",
      });
      if (taps > 0) setTapPlay({ key, count: taps });

      // Blind-flip reveal: show the flipped hole card, which otherwise vanishes the
      // instant it burns or gets eaten. Fail path carries the card on the event; the
      // success path is the PLAYED event we tagged with `blind`.
      const failFlip = events.find(
        (e): e is Extract<GameEvent, { type: "BLIND_FLIP_FAILED" }> => e.type === "BLIND_FLIP_FAILED",
      );
      const blindPlay = events.find(
        (e): e is Extract<GameEvent, { type: "PLAYED" }> => e.type === "PLAYED" && e.blind === true,
      );
      if ((failFlip || blindPlay) && view && !sd) {
        const flipSeat = failFlip ? failFlip.seat : blindPlay!.seat;
        const card = failFlip ? failFlip.card : blindPlay!.cards[0];
        // The outcome is read from the whole batch (a last joker you eat is "eaten").
        const outcome = flipOutcome(events, flipSeat);
        const who =
          flipSeat === seat
            ? "you"
            : players.find((p) => p.profile_id === view.seats[flipSeat]?.playerId)?.display_name ?? REMOVED_PLAYER_NAME;
        setMysteryReveal({ card, who, outcome, key });
      }

      // "SHITHEAD!" — a player just played down to their final card (one card left
      // across all zones). Refills happen inside the same action, so a post-move
      // count of 1 only ever means a genuine last card.
      // (`lastCardSeats` is worked out above, where the batch sound is chosen: the knock goes with this balloon.)
      if (lastCardSeats.length) setShithead({ seat: lastCardSeats[lastCardSeats.length - 1], key });
    }
  }
  const clearBurn = useCallback((key: number) => setBurnKey((prev) => (prev === key ? null : prev)), []);
  // Native app only: a warning buzz when I take the pile (once per banner).
  const eatBannerKey = eatBanner?.key ?? 0;
  useEffect(() => {
    if (eatBannerKey !== 0) haptic("warning");
  }, [eatBannerKey]);
  const clearEat = useCallback((key: number) => setEatBanner((prev) => (prev?.key === key ? null : prev)), []);
  const clearCallout = useCallback((key: number) => setActionCallout((prev) => (prev?.key === key ? null : prev)), []);
  const clearMystery = useCallback((key: number) => setMysteryReveal((prev) => (prev?.key === key ? null : prev)), []);
  const clearShithead = useCallback((key: number) => setShithead((prev) => (prev?.key === key ? null : prev)), []);
  useExpire(burnKey, 700, clearBurn);
  useExpire(eatBanner?.key ?? null, 1800, clearEat);
  useExpire(actionCallout?.key ?? null, 1500, clearCallout);
  useExpire(mysteryReveal?.key ?? null, 1800, clearMystery);
  useExpire(shithead?.key ?? null, 2000, clearShithead);

  // Chat identity + transient GIF reactions popping over seats (keyed by playerId)
  const me = useMemo(() => {
    const p = players.find((pl) => pl.profile_id === currentUserId);
    return { id: currentUserId, name: p?.display_name ?? "You", avatar: p?.avatar ?? "♠" };
  }, [players, currentUserId]);

  const [seatReactions, setSeatReactions] = useState<
    Record<string, { url: string; key: number }>
  >({});
  const reactionCounterRef = useRef(0);
  const reactionTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const handleSeatReaction = useCallback((senderId: string, gifUrl: string) => {
    const key = ++reactionCounterRef.current;
    setSeatReactions((prev) => ({ ...prev, [senderId]: { url: gifUrl, key } }));
    const timers = reactionTimersRef.current;
    if (timers[senderId]) clearTimeout(timers[senderId]);
    timers[senderId] = setTimeout(() => {
      setSeatReactions((prev) => {
        if (prev[senderId]?.key !== key) return prev;
        const next = { ...prev };
        delete next[senderId];
        return next;
      });
    }, SEAT_REACTION_MS);
  }, []);

  useEffect(() => {
    const timers = reactionTimersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  // Single chat subscription — inert when disableChat (empty roomId → no channel).
  const chat = useRoomChat(chatOff ? "" : roomId, me, handleSeatReaction);

  // League rail (spec 2.5). A spectator reads and writes the rail chat; a seated player only when
  // this device turned the Rail tab on (off by default: nothing is subscribed, no dot). Rail emotes
  // go to the reaction strip, never to a seat bubble.
  const playerRail = !rail && leagueRail && !disableChat && !!roomId;
  const [railPref] = useRailChatPref();
  const railChatRoom = rail ? railRoomId : playerRail && railPref ? roomId : "";
  const railChat = useRailChat(railChatRoom, me, rail ? "rail" : "table", rail && railGuest);
  const watchers = useRailWatchers(gameId, playerRail);
  const [railDraft] = useState(createChatDraft);
  const [railTab, setRailTab] = useState<ChatRailTab>("chat");

  // Emote picker: live games go through the chat transport (which shows it locally
  // too); practice has no network, so show it directly with the same 1500 ms cooldown.
  const lastPracticeEmoteRef = useRef(0);
  const sendEmote = chat.sendEmote;
  const handlePickEmote = useCallback(
    (key: EmoteKey) => {
      if (!disableChat) {
        sendEmote(key);
        return;
      }
      const now = Date.now();
      if (now - lastPracticeEmoteRef.current < 1500) return;
      lastPracticeEmoteRef.current = now;
      handleSeatReaction(me.id, emoteUrl(key, pickVariant(key)));
    },
    [disableChat, sendEmote, handleSeatReaction, me.id],
  );

  // Lock document scroll while the game stage owns the viewport (phone and desktop are no-scroll).
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Running play-log: accumulate event lines here (always mounted) so a feed that only mounts while
  // the chat sheet is open never loses history. A store, so the effect below can add to it.
  const [playLog] = useState(createPlayLog);
  const logLines = usePlayLog(playLog);
  const logSeenSeqRef = useRef(-1);
  // Batches whose lines wait for the held view's release: the flip's lines would give the
  // outcome away. Flushed, in order, in the first pass that no longer holds.
  const logPendingRef = useRef<{ events: GameEvent[]; seq: number }[]>([]);
  const holdingView = isHoldingView({ held: showdown?.held, phase: showdown?.phase });
  useEffect(() => {
    if (!view) return;
    if (lastEvents.seq !== logSeenSeqRef.current) {
      if (lastEvents.seq < logSeenSeqRef.current) {
        playLog.reset(); // new game
        logPendingRef.current = [];
      }
      logSeenSeqRef.current = lastEvents.seq;
      if (startsNewGame(lastEvents.events)) {
        playLog.reset(); // a new deal in the same table: the old game's lines go
        logPendingRef.current = [];
      }
      logPendingRef.current.push({ events: lastEvents.events, seq: lastEvents.seq });
    }
    if (holdingView) return;
    const resolve = (s: number): string => {
      if (s === seat) return "You";
      const pid = view.seats[s]?.playerId;
      return players.find((p) => p.profile_id === pid)?.display_name ?? REMOVED_PLAYER_NAME;
    };
    const batches = logPendingRef.current;
    logPendingRef.current = [];
    for (const batch of batches) {
      const fresh = batch.events
        .map((e) => eventLineFor(e, resolve))
        .filter((l): l is NonNullable<typeof l> => l !== null)
        .map((l) => ({ text: l.text, accent: l.accent }));
      playLog.append(fresh, Date.now());
    }
  }, [lastEvents.seq, holdingView]); // eslint-disable-line react-hooks/exhaustive-deps

  // Practice bots react with emotes (DEV-590): the seat reaction the player's own emotes use, plus
  // a play-log line. Inert in live games.
  const showBotEmote = useCallback(
    (bot: BotEmote) => {
      handleSeatReaction(bot.id, emoteUrl(bot.emote, pickVariant(bot.emote)));
      const name = players.find((p) => p.profile_id === bot.id)?.display_name ?? "Bot";
      const label = EMOTES.find((e) => e.key === bot.emote)?.label ?? bot.emote;
      playLog.append([{ text: `${name}: ${label}` }], Date.now());
    },
    [handleSeatReaction, players, playLog],
  );
  useBotEmotes({
    enabled: disableChat,
    view,
    lastEvents,
    players,
    moment: { phase: view?.phase ?? null, showdown: showdown !== null, burn: burn !== null, holding: holdingView },
    onEmote: showBotEmote,
  });

  function showTicker(msg: string, durationMs = 2500) {
    if (tickerTimerRef.current) clearTimeout(tickerTimerRef.current);
    setTicker({ text: msg, key: ++tickerCounterRef.current });
    tickerTimerRef.current = setTimeout(() => setTicker(null), durationMs);
  }

  // Toggle card selection (same-rank only)
  function toggleCard(id: string) {
    if (!view || !legal) return;
    haptic("light"); // native app only: a no-op on the web
    setSelected((stored) => {
      const seatData = view.seats[seat!];
      // Active zone is hand until empty, then face-up — pool both so same-rank
      // grouping works for either.
      const pool = [...(seatData?.hand ?? []), ...(seatData?.faceUp ?? [])];
      return nextSelection(pruneSelection(stored, pool), id, pool);
    });
  }

  // Plays exactly the given cards. The stage passes the cards it draws as
  // selected (see TableStage), so what is sent is always what the player sees.
  async function playCards(cardIds: string[]) {
    haptic("light");
    if (!cardIds.length) return;
    await send({ type: "playCards", cardIds });
    setSelected([]);
    showTicker(`Played ${cardIds.length} card${cardIds.length > 1 ? "s" : ""}!`);
  }

  // Picking up (or flipping) ends the turn: a pick left over would otherwise survive into
  // the next turn, where that card may no longer be playable.
  async function handlePickUp() {
    haptic("light");
    await send({ type: "pickUpPile" });
    setSelected([]);
    showTicker("Picked up the pile 😬");
  }

  async function handleBlindFlip(holeIndex: number) {
    // Decided now, from your seat, before anything is sent (what is sent does not change).
    const mine = view && seat !== null ? view.seats[seat] : undefined;
    setOwnLastFlip(
      mine ? isLastCardFlip({ handCount: mine.handCount, faceUpCount: mine.faceUp.length, holeCount: mine.holeCount }) : false,
    );
    await send({ type: "blindFlip", holeIndex });
    setSelected([]);
  }

  // A swap happens on the second card tap (a hand card and a face-up card, either order), so
  // there is no Swap button and "Done swapping" never moves. One swap in flight at a time.
  async function swapPair(handCardId: string, faceUpCardId: string) {
    if (swapInFlight.current) return;
    swapInFlight.current = true;
    try {
      await send({ type: "swapCards", handCardId, faceUpCardId });
      // One card tap per swap (owner's choice), once the swap is confirmed and the cards move.
      // Your device only: the engine emits no swap event, so nobody else hears it.
      playTaps(1);
      setSwapsDone((n) => n + 1);
      showTicker("Swapped!");
    } finally {
      swapInFlight.current = false;
      setSwapHandId(null);
      setSwapFaceUpId(null);
    }
  }

  async function handleLockSwap() {
    playMenuClick(); // the click, on your device, the moment you press Done swapping
    await send({ type: "lockSwap" });
    setSelected([]);
    showTicker("Done swapping ✓");
  }

  async function handleForceStart() {
    try {
      await fetch(`/api/games/${gameId}/force-start`, { method: "POST" });
      // view refreshes via realtime broadcast + the next fetchView
    } catch {
      // ignore — host can retry
    }
  }

  function handleSwapSelectHand(id: string) {
    if (swapInFlight.current) return;
    const next = swapHandId === id ? null : id;
    setSwapHandId(next);
    if (next && swapFaceUpId) void swapPair(next, swapFaceUpId);
  }

  function handleSwapSelectFaceUp(id: string) {
    if (swapInFlight.current) return;
    const next = swapFaceUpId === id ? null : id;
    setSwapFaceUpId(next);
    if (next && swapHandId) void swapPair(swapHandId, next);
  }

  // ── Loading state ────────────────────────────────────────────────────────────
  if (!view || !legal) {
    return (
      <FeltPage className="flex min-h-screen items-center justify-center bg-ft-felt px-4">
        <div className="text-center">
          <div className="mb-6 animate-pulse text-8xl text-ft-gold">♠</div>
          <h2 className="mb-4 font-ft-display text-4xl text-ft-gold sm:text-6xl">DEALING…</h2>
          {resolving && <p className="mt-2 font-ft-body text-xs text-ft-text/70">Settling deadline…</p>}
        </div>
      </FeltPage>
    );
  }

  // The engine allows more than four seats on one deck, but nothing creates such a game.
  if (!fitsTable(view.seats.length)) return <TooManyPlayers />;

  // What the table draws: the view from before the flip while a last-card showdown builds up.
  // (A burn moment draws its own held view; the two never run together.)
  const showdownView = pickDisplayView({ live: view, held: showdown?.held, phase: showdown?.phase });
  const shownView = burn && !showdown ? burn.held : showdownView;
  const mySeatData = seat !== null ? shownView.seats[seat] : null;
  const isMyTurn = shownView.activeSeat === seat && shownView.phase === "turn";
  const isSwapPhase = view.phase === "swap";

  // Swap phase: who hasn't locked yet
  const swapPending = isSwapPhase
    ? view.seats.filter((s) => !s.lockedSwap && !s.out).map((s) => {
        const p = players.find((pl) => pl.profile_id === s.playerId);
        return playerNameOrRemoved(p?.display_name);
      })
    : [];

  const myLockedSwap = mySeatData?.lockedSwap ?? false;
  // The swap count is per swap phase (live rooms keep this view mounted across rounds).
  if (!isSwapPhase && swapsDone !== 0) setSwapsDone(0);

  // Only seated players can react: a round button at the right end of the action bar.
  const emotePicker = mySeatData ? <EmoteButton onPick={handlePickEmote} align="right" /> : undefined;

  // The chat + play-log feed, shared by the phone sheet and the desktop side panel. Live shows
  // chat and game activity merged chronologically; practice (disableChat) shows the activity log
  // only. The unsent text is a store held above (chatDraft), so it survives the window crossing
  // 1024px (sheet and side panel are two mounts).
  const feed = chatOff ? (
    <FeltPlayLog logLines={logLines} />
  ) : (
    <FeltChatFeed
      messages={chat.messages}
      send={chat.send}
      sendEmote={handlePickEmote}
      me={me}
      logLines={logLines}
      mascotHolderId={holderId}
      draft={chatDraft}
      roomId={roomId}
    />
  );

  // The rail chat feed: a spectator's whole chat sheet, or a player's "Rail" tab.
  const railFeed = railChatRoom ? (
    <>
      <RailChatHint audience={rail ? "rail" : "table"} guest={rail && railGuest} />
      <FeltChatFeed
        notice={railChat.notice}
        messages={railChat.messages}
        send={railChat.send}
        sendEmote={railChat.sendEmote}
        me={me}
        mascotHolderId={holderId}
        logLines={rail ? logLines : NO_RAIL_LOG}
        draft={railDraft}
        roomId={railChatRoom}
      />
    </>
  ) : null;
  const sheetFeed = rail ? (railFeed ?? feed) : railFeed ? (
    <ChatRailTabs tab={railTab} onTab={setRailTab} chat={feed} rail={railFeed} railUnread={railChat.messages.length > 0} />
  ) : feed;

  // What the moment stickers show.
  const feltMoments: FeltMomentsProps = {
    burnFlash,
    callout: actionCallout,
    mystery: mysteryReveal
      ? { card: mysteryReveal.card, who: mysteryReveal.who, outcome: mysteryReveal.outcome, key: mysteryReveal.key }
      : null,
    eat: eatBanner ? { misplay: eatBanner.misplay, key: eatBanner.key } : null,
    ticker,
    error: lastError ?? null,
  };

  const actInterrupt = actInterruptKey(view, legal) !== null;
  // The game-over screen waits for a running showdown to end.
  const revealed = !showdown && !burn;
  const showGameOver = (exited || view.phase === "finished") && revealed;

  return (
    <div className={`relative min-h-screen overflow-hidden bg-ft-felt`}>
      {backdrop && (
        // A dim picture behind the stage (the stage is fixed at z-10 and goes transparent, see
        // TableStage `showBackdrop`); the table's sizes and layout are not touched.
        <div
          aria-hidden
          data-journey-backdrop
          className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center opacity-45"
          style={{ backgroundImage: `url(${backdrop})` }}
        />
      )}
      {(exited || showGameOver) && renderGameOver?.({ finishedOrder: view.finishedOrder, players: shownPlayers, revealed })}
      {showGameOver && !renderGameOver && (
        <GameOver
          finishedOrder={view.finishedOrder}
          players={shownPlayers}
          roomId={roomId}
          hostId={hostId}
          currentUserId={currentUserId}
          onPlayAgain={onPlayAgain}
          onQuit={onQuit}
          onBackToLobby={onBackToLobby}
          series={series}
          ruleset={rulesetOf(view.config)}
          desktop={isDesktop}
        />
      )}

      {/* ── Moments: screen-reader announcements and the winner's confetti ── */}
      <MomentsAnnouncer {...feltMoments} won={confetti !== null && showdown === null} />
      <ShowdownAnnouncer view={showdown} />
      <BurnAnnouncer text={burn ? `${burn.tag}. ${burn.who}.${burn.key % 2 ? " " : ""}` : ""} />
      <InterruptAnnouncer view={view} legal={legal} players={shownPlayers} />
      {confetti && <Confetti key={confetti.id} label={confettiLabel} onDone={() => setConfetti(null)} />}

      {/* ── The table: phone column or desktop table + side panel ── */}
      <TableStage
        layout={tableLayout}
        lastEvents={holdingView || burn ? undefined : lastEvents}
        flightEvents={lastEvents}
        holdFlights={holdingView || burn !== null}
        lastError={lastError ?? null}
        burn={burn && !showdown ? burn : null}
        view={shownView}
        legal={legal}
        seat={seat}
        players={shownPlayers}
        mySeatData={mySeatData}
        isMyTurn={isMyTurn}
        selected={selected}
        onToggleCard={toggleCard}
        onSetSelection={setSelected}
        onBlindFlip={handleBlindFlip}
        onPlay={playCards}
        onPickUp={handlePickUp}
        swapHandId={swapHandId}
        swapFaceUpId={swapFaceUpId}
        onSwapSelectHand={handleSwapSelectHand}
        onSwapSelectFaceUp={handleSwapSelectFaceUp}
        onLockSwap={handleLockSwap}
        myLockedSwap={myLockedSwap}
        swapsDone={swapsDone}
        swapPending={swapPending}
        hostId={hostId}
        currentUserId={currentUserId}
        onForceStart={handleForceStart}
        burnFlash={burnFlash}
        stickerShowing={!!(feltMoments.mystery || feltMoments.eat || feltMoments.burnFlash || feltMoments.callout)}
        moments={
          <>
            <MomentsLayer {...feltMoments} />
            {showdown && (
              // Hidden, not unmounted, while an interrupt needs you: remounting would replay its sound.
              <div className={actInterrupt ? "hidden" : "contents"}>
                <Showdown key={showdown.key} who={showdown.who} card={showdown.card} result={showdown.result} position={showdown.position} phase={showdown.phase} party={showdown.party} winner={showdown.winner} />
              </div>
            )}
          </>
        }
        popup={
          // An interrupt that needs you wins over a running showdown (the overlay is hidden
          // while it lasts); one you only watch waits until the showdown is over.
          showdown && !actInterrupt ? null : (
            <InterruptPopup view={view} legal={legal} players={shownPlayers} send={send} serverNow={serverNow} />
          )
        }
        reactions={seatReactions}
        feed={sheetFeed}
        messageCount={rail ? railChat.received : chat.received + railChat.received}
        chatLabel={rail ? "Rail chat" : undefined}
        railLayer={<RailOverlay watchers={playerRail ? watchers : 0} reactions={railChatRoom ? railChat.reactions : []} />}
        menuExtra={
          playerRail ? (
            <div className="space-y-1.5">
              <FeltSwitch label="Rail chat" on={railPref} onToggle={() => setRailChatPref(!railPref)} />
              <p className="m-0 px-2 font-ft-body text-[13px] font-medium leading-snug text-ft-text/70">
                {railMenuHint(railAudience)}
              </p>
            </div>
          ) : undefined
        }
        disableChat={chatOff}
        onPlayAgain={onPlayAgain}
        onQuit={onQuit}
        serverNow={serverNow}
        send={send}
        announce={shithead}
        emotePicker={emotePicker}
        roomCode={roomCode}
        isPractice={disableChat === true}
        title={tableTitle}
        extra={tableExtra}
        loadProfile={chatOff ? undefined : fetchPlayerCard}
        railStrip={railStrip}
        gameOver={showGameOver}
        showdown={showdown !== null || burn !== null}
        showBackdrop={backdrop !== undefined}
        skin={shownSkin}
        skinPicker={skinPicker}
      />
    </div>
  );
}

/** Runs `clear(key)` after `ms` once a moment with this key is showing; a new key or unmount cancels it. */
function useExpire(key: number | null, ms: number, clear: (key: number) => void) {
  useEffect(() => {
    if (key === null) return;
    const id = setTimeout(() => clear(key), ms);
    return () => clearTimeout(id);
  }, [key, ms, clear]);
}

/**
 * Seats that just played down to their final card (one card left across all zones), for the
 * SHITHEAD! balloon and its knock. Refills happen inside the same action, so a post-move count of 1
 * only ever means a genuine last card.
 */
function lastCardSeatsOf(events: readonly GameEvent[], view: GameView): number[] {
  return events
    .filter((e): e is Extract<GameEvent, { type: "PLAYED" }> => e.type === "PLAYED")
    .map((e) => e.seat)
    .filter((s) => {
      const sv = view.seats[s];
      return !!sv && !sv.out && sv.handCount + sv.faceUp.length + sv.holeCount === 1;
    });
}

/** The table layout for this window: desktop at the lg breakpoint (min-width:1024px), the landscape
 *  phone for a short, wide window under it (`isLandscapePhone`), else the phone column. Resolves
 *  synchronously on the first (client-side) render, so the correct stage mounts without a flash. */
function readLayoutQueries() {
  return {
    desktop: window.matchMedia("(min-width: 1024px)").matches,
    landscape: window.matchMedia(LANDSCAPE_QUERY).matches,
  };
}

function useTableLayout(): TableLayout {
  const [state, setState] = useState(() =>
    typeof window !== "undefined" ? readLayoutQueries() : { desktop: false, landscape: false },
  );
  useEffect(() => {
    const queries = [window.matchMedia("(min-width: 1024px)"), window.matchMedia(LANDSCAPE_QUERY)];
    const update = () => {
      const next = readLayoutQueries();
      setState((cur) => (cur.desktop === next.desktop && cur.landscape === next.landscape ? cur : next));
    };
    update();
    queries.forEach((mq) => mq.addEventListener("change", update));
    return () => queries.forEach((mq) => mq.removeEventListener("change", update));
  }, []);
  return tableLayoutFor(state.desktop, state.landscape);
}
