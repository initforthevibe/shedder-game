"use client";

import { displayText, isCleanCopyNow } from "@/lib/copy/clean";
import { useState, useEffect, useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { subscribeRoom } from "@/lib/realtime/roomChannel";
import { withMascot } from "@/lib/avatars";
import { MAX_PLAYERS } from "@/lib/game/config";
import { NETWORK_ERROR_MESSAGE, startRoomErrorMessage } from "@/lib/game/playErrors";
import { rulesetOf } from "@/lib/analytics/helpers";
import { track } from "@/lib/analytics/track";
import GameTable from "./GameTable";
import LobbyView from "./LobbyView";
import { LobbyRulesEditor } from "./LobbyRulesEditor";
import { useRoomChat } from "@/lib/chat/useRoomChat";
import { lobbySummary } from "@/lib/game/lobbySummary";
import type { SeriesSnapshot } from "@/lib/game/series";
import { roomView } from "@/lib/game/roomView";
import FeltChatFeed from "@/components/table/chat/FeltChatFeed";
import { createChatDraft } from "@/components/table/chat/chatDraft";
import type { FeedLogLine } from "@/components/table/chat/feedItems";
import { FeltPage } from "@/components/ui/FeltPage";
import { SiteNav } from "@/components/home/SiteNav";
import { InvitePanel } from "@/components/invites/InvitePanel";
import { railAudience, railStateOf, railWatchable, type RoomLeagueRail } from "@/lib/rail/lobbyNotice";

// The lobby has no play log; a stable empty list keeps the feed's merge memoised.
const NO_LOG_LINES: FeedLogLine[] = [];

interface Player {
  profile_id: string;
  seat: number;
  display_name: string | null;
  avatar: string | null;
}

interface Room {
  id: string;
  code: string;
  status: "lobby" | "playing";
  host_id: string;
  ruleset: {
    timers?: { turnMs?: number };
    prison?: Record<string, boolean>;
    cards?: Record<string, boolean>;
  } | null;
}

interface LobbyProps {
  room: Room;
  players: Player[];
  currentUserId: string;
  initialGameId?: string | null;
  /** Loser of the room's latest finished game (wears the mascot), or null. */
  initialHolderId: string | null;
  /** The room plays a SHIT series (DEV-541). */
  seriesOn?: boolean;
  /** Letters so far (derived on the server); null when the room has no series or the read failed. */
  series?: SeriesSnapshot | null;
  /**
   * The room belongs to a league (`rooms.league_id`): its rail switch (`rooms.rail_enabled`), the league's
   * level, whether outsider watching is confirmed and whether a non-member is seated (`RoomLeagueRail`).
   * Null for a plain room. Who can watch follows from those, see `railStateOf`.
   */
  league?: RoomLeagueRail | null;
}

export default function Lobby({ room, players, currentUserId, initialGameId, initialHolderId, seriesOn = false, series = null, league = null }: LobbyProps) {
  const router = useRouter();
  const [gameId, setGameId] = useState<string | null>(initialGameId ?? null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [livePlayers, setLivePlayers] = useState<Player[]>(players);
  // The unsent chat text lives in a store owned here, like the table's, so it never resets on a re-render.
  const [chatDraft] = useState(createChatDraft);

  // The finished game this player closed with "Back to lobby" (this client only; nothing is
  // stored or broadcast). Keyed by game id, so a newly dealt game never opens in the lobby.
  const [lobbyGameId, setLobbyGameId] = useState<string | null>(null);

  const isHost = room.host_id === currentUserId;

  // The game that was shown at mount (or arrives with a refreshed page) wins over local state.
  // Only a non-null id counts: a refresh after the game ended carries null and must not
  // pull the player off the game-over screen.
  const [seenInitialGameId, setSeenInitialGameId] = useState(initialGameId ?? null);
  if (initialGameId && initialGameId !== seenInitialGameId) {
    setSeenInitialGameId(initialGameId);
    setGameId(initialGameId);
  }

  // Who wears the mascot. Starts from the server value and follows it when a refresh brings
  // a new one; in between, this client updates it itself when a round ends.
  const [holderId, setHolderId] = useState<string | null>(initialHolderId);
  const [seenInitialHolderId, setSeenInitialHolderId] = useState<string | null>(initialHolderId);
  if (initialHolderId !== seenInitialHolderId) {
    setSeenInitialHolderId(initialHolderId);
    setHolderId(initialHolderId);
  }

  // Refs read by the realtime handler, which is registered once per room.
  const gameIdRef = useRef<string | null>(gameId);
  useEffect(() => {
    gameIdRef.current = gameId;
  }, [gameId]);
  // The loser of the game this client watched finish: { game, loser }. Set by GameTable.
  const finishedRef = useRef<{ gameId: string | null; loserId: string } | null>(null);
  const handleFinished = useCallback(
    (loserId: string) => {
      finishedRef.current = { gameId, loserId };
    },
    [gameId],
  );

  // Realtime subscription. Always on, whether or not a game is running at mount: this is how
  // a client that loaded mid-game hears about the next round. It goes through the shared room
  // channel because useGame listens on the same topic (see roomChannel.ts).
  useEffect(() => {
    return subscribeRoom(room.id, {
      // Someone joined — refresh server data to get updated player list
      onLobby: () => router.refresh(),
      // Joined or rejoined: a client that reconnects after missing a new-round broadcast
      // catches up here, and the render-phase re-sync of initialGameId / initialHolderId
      // applies what the server says. Fires on join and on each rejoin only, so no loop.
      onSubscribed: () => router.refresh(),
      onUpdate: ({ gameId: nextGameId }) => {
        const current = gameIdRef.current;
        if (!nextGameId || nextGameId === current) return;
        if (current) {
          // A new round replaces one we were showing, so that one ended. Its loser wears
          // the mascot from now on: the one we saw finish, or, if we missed the finish,
          // whatever the server says once the page refreshes.
          const finished = finishedRef.current;
          if (finished && finished.gameId === current) setHolderId(finished.loserId);
          else router.refresh();
        }
        finishedRef.current = null;
        gameIdRef.current = nextGameId;
        setGameId(nextGameId);
      },
    });
  }, [room.id, router]);

  // Coming back to a backgrounded tab: the socket may have dropped and missed a round change,
  // so re-pull server props (mirrors the visibility refetch in useGame). Not run on mount.
  useEffect(() => {
    function onVisibilityChange() {
      if (document.visibilityState === "visible") router.refresh();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [router]);

  // Sync players when server refreshes (Next.js re-renders with new props)
  useEffect(() => {
    setLivePlayers(players);
  }, [players]);

  const me = useMemo(() => {
    const p = livePlayers.find((pl) => pl.profile_id === currentUserId);
    return { id: currentUserId, name: p?.display_name ?? "You", avatar: p?.avatar ?? "♠" };
  }, [livePlayers, currentUserId]);

  const inLobby = roomView({ gameId, lobbyGameId }) === "lobby";
  // The table's own chat hook runs while the game table is mounted; the lobby's only while the lobby shows.
  const lobbyChatRoomId = inLobby ? room.id : "";
  const lobbyChat = useRoomChat(lobbyChatRoomId, me);

  // Read after hydration: the server and first client render say "no share sheet".
  const canShare = useSyncExternalStore(
    () => () => {},
    () => typeof navigator !== "undefined" && !!navigator.share,
    () => false,
  );
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    [],
  );

  const handleCopy = useCallback(async () => {
    try {
      if (canShare) {
        await navigator.share({
          title: displayText("Join my Shithead table!", isCleanCopyNow()),
          text: `Room code: ${room.code}`,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(room.code);
        setCopied(true);
        if (copyTimer.current) clearTimeout(copyTimer.current);
        copyTimer.current = setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // share dialog dismissed — no-op
    }
  }, [room.code, canShare]);

  // "Back to lobby" on the game-over screen: show this player the room lobby (same room, same
  // group). The finished game's loser wears the mascot from now on, as when the next round arrives.
  const handleBackToLobby = useCallback(() => {
    const finished = finishedRef.current;
    if (finished && finished.gameId === gameIdRef.current) setHolderId(finished.loserId);
    setLobbyGameId(gameIdRef.current);
  }, []);

  async function handleStart() {
    setStarting(true);
    setStartError(null);
    try {
      const res = await fetch(`/api/rooms/${room.id}/start`, { method: "POST" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setStartError(startRoomErrorMessage(res.status, json?.error));
        return;
      }
      track("game_started", { players: livePlayers.length, mode: "live", ruleset: rulesetOf(room.ruleset) });
      setGameId(json.gameId);
    } catch {
      setStartError(NETWORK_ERROR_MESSAGE);
    } finally {
      setStarting(false);
    }
  }

  // When a gameId arrives, render the game table. It gets the real players and swaps in the
  // mascot itself, because the holder changes the moment a round finishes.
  if (!inLobby && gameId) {
    return (
      <GameTable
        key={gameId}
        gameId={gameId}
        roomId={room.id}
        players={livePlayers}
        hostId={room.host_id}
        currentUserId={currentUserId}
        roomCode={room.code}
        previousHolderId={holderId}
        onFinished={handleFinished}
        onBackToLobby={handleBackToLobby}
        seriesOn={seriesOn}
        leagueRail={league ? railWatchable(league) : false}
        railAudience={league ? railAudience(league) : "members"}
      />
    );
  }

  const summary = lobbySummary(room.ruleset);

  return (
    <FeltPage>
      {/* The page already knows who is signed in: no extra Supabase calls from the nav. */}
      <SiteNav signedInAs={livePlayers.find((pl) => pl.profile_id === currentUserId)?.display_name ?? "Account"} />
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-4">
        <LobbyView
          code={room.code}
          players={withMascot(livePlayers, holderId)}
          maxPlayers={MAX_PLAYERS}
          currentUserId={currentUserId}
          hostId={room.host_id}
          summary={summary}
          series={seriesOn ? (series ?? { letters: {}, over: false, officialShitheadId: null }) : null}
          isHost={isHost}
          rail={league ? railStateOf(league) : null}
          starting={starting}
          startError={startError}
          copied={copied}
          canShare={canShare}
          onCopy={handleCopy}
          onStart={handleStart}
          invite={
            <InvitePanel
              kind="room"
              path={`/room/${room.id}`}
              roomCode={room.code}
              inviterName={me.name === "You" ? undefined : me.name}
            />
          }
          rulesEditor={
            isHost ? (
              <LobbyRulesEditor
                roomId={room.id}
                ruleset={room.ruleset as Parameters<typeof LobbyRulesEditor>[0]["ruleset"]}
                series={seriesOn}
                league={league}
                onSaved={() => router.refresh()}
              />
            ) : undefined
          }
          chat={
            // Live chat + emotes (lobby): the felt feed, same messages and senders as before.
            <FeltChatFeed
              messages={lobbyChat.messages}
              send={lobbyChat.send}
              sendEmote={lobbyChat.sendEmote}
              me={me}
              mascotHolderId={holderId}
              logLines={NO_LOG_LINES}
              draft={chatDraft}
              roomId={room.id}
            />
          }
        />
      </main>
    </FeltPage>
  );
}
