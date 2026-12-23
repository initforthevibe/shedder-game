"use client";

import { useCopy } from "@/lib/copy/useCleanCopy";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { avatarUrl } from "@/lib/avatars";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { FeltPage } from "@/components/ui/FeltPage";
import { PillButton } from "@/components/ui/PillButton";
import { HomeIcon, PlayAgainIcon, QuitIcon } from "./gameOverIcons";
import { Stamp } from "@/components/ui/Stamp";
import type { Ruleset } from "@/lib/analytics/events";
import { track } from "@/lib/analytics/track";
import { SeriesLetters } from "@/components/ui/SeriesLetters";
import { dealLabel, lettersOf, type SeriesSnapshot } from "@/lib/game/series";
import { standings, type Standing, type StandingsPlayer } from "./standings";

/** The Run it back button comes back this long after a successful request, if no new round arrived. */
const RESTART_SAFETY_MS = 10_000;

/** A profile picture as the felt ring; a legacy symbol (or nothing) as a ringed letter. */
function Picture({ avatar, name, size }: { avatar: string; name: string; size: number }) {
  const url = avatarUrl(avatar);
  if (url) return <AvatarRing src={url} alt="" size={size} bg="#6b3fa0" className="shadow-[2px_2px_0_#1a1340]!" />;
  return (
    <span
      aria-hidden
      className="grid flex-none place-items-center rounded-full border-[3px] border-ft-ink bg-ft-hero text-white shadow-[2px_2px_0_#1a1340]"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.55) }}
      title={name}
    >
      {avatar}
    </span>
  );
}

function Row({ row, isMe, desktop, letters }: { row: Standing; isMe: boolean; desktop: boolean; /** SHIT series letters, or null outside a series. */ letters: number | null }) {
  const { t } = useCopy();
  const tone = row.isWinner
    ? "bg-ft-gold text-ft-ink"
    : row.isShithead
      ? "bg-ft-red text-white"
      : "bg-ft-hero text-white";
  return (
    <li className={`flex ${desktop ? "min-h-[62px] gap-3 px-3.5 py-2" : "min-h-[52px] gap-2.5 px-2.5 py-1.5"} items-center rounded-2xl border-[3px] border-ft-ink shadow-[2px_3px_0_#1a1340] ${tone}`}>
      <span aria-hidden className={`w-5 flex-none text-center font-ft-display ${desktop ? "text-[22px]" : "text-[18px]"}`}>{row.position}</span>
      <Picture avatar={row.avatar} name={row.name} size={desktop ? 44 : 36} />
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span className={`max-w-full truncate font-ft-display leading-tight ${desktop ? "text-[22px]" : "text-[18px]"}`}>
          {row.name}
          {isMe && <span className={`ml-1 font-bold opacity-80 ${desktop ? "text-[15px]" : "text-[13px]"}`}>(you)</span>}
        </span>
        {letters !== null && (
          <span className="mt-1">
            <SeriesLetters count={letters} fresh={row.isShithead} size="sm" />
          </span>
        )}
        {/* Under the name, so a long name keeps the whole row width. */}
        {row.isShithead && (
          <Stamp tone="cream" className="mt-0.5 -rotate-3! px-1.5! py-[3px]! text-[12px]! shadow-[2px_2px_0_#1a1340]!">
            {t("gameover.badge")}
          </Stamp>
        )}
      </span>
      <span className={`flex-none text-right font-ft-display leading-none ${desktop ? "text-[26px]" : "text-[20px]"}`}>
        +{row.points}
        <span className="sr-only"> points</span>
      </span>
    </li>
  );
}

/**
 * The game-over screen on the table (phone and desktop): a dark
 * felt scrim over the table and a panel with the headline (depends on you), the standings with
 * league points (`pointsFor`) and the buttons. Live host: Run it back (a request to the
 * room's rematch route, then `router.refresh()`); live guest: a waiting line; live players also get Back to lobby (this player only: the room's lobby) and New table and Home links; practice: Play again, Quit and Home.
 * It is a modal dialog labelled by the headline; focus moves to the main button (the panel when
 * there is none). The caller makes the table behind it inert and unmounts this when the next
 * round's view arrives, so no "Dealing…" state survives into the next game over. On desktop it
 * is a little larger but never wider than 480px, so it does not stretch across a big window.
 */
export function GameOver({
  finishedOrder,
  players,
  roomId,
  hostId,
  currentUserId,
  onPlayAgain,
  onQuit,
  onBackToLobby,
  series = null,
  autoFocus = true,
  ruleset = "basic",
  desktop = false,
}: {
  finishedOrder: readonly string[];
  /** Pass the mascot-adjusted list the table draws, so the new shithead wears the mascot. */
  players: readonly StandingsPlayer[];
  roomId: string;
  hostId: string;
  currentUserId: string;
  onPlayAgain?: () => void;
  onQuit?: () => void;
  /** Live only: close this screen and show the room lobby (this player only). */
  onBackToLobby?: () => void;
  /** The room's SHIT series after this game (DEV-541), or null outside a series (or while it loads). */
  series?: SeriesSnapshot | null;
  /** Move focus to the main button on mount. The styleguide shows several at once and turns it off. */
  autoFocus?: boolean;
  /** Reported with game_started when this screen deals the next round. */
  ruleset?: Ruleset;
  /** The window is desktop-sized: larger type and picture, 480px panel. */
  desktop?: boolean;
}) {
  const router = useRouter();
  const { t } = useCopy();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false); // synchronous latch: a fast double tap cannot send twice
  const safetyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [restarting, setRestarting] = useState(false);
  const [restartError, setRestartError] = useState<string | null>(null);

  const rows = standings(finishedOrder, players);
  const me = rows.find((r) => r.playerId === currentUserId);
  const isHost = currentUserId === hostId;
  const practice = onPlayAgain !== undefined;

  const seriesOver = series?.over ?? false;
  const official = seriesOver ? rows.find((r) => r.playerId === series?.officialShitheadId) : undefined;
  const iAmOfficial = !!official && official.playerId === currentUserId;

  const headline = official
    ? iAmOfficial
      ? t("gameover.officialMine")
      : t("gameover.officialOther", { name: official.name })
    : me?.isWinner ? "You win!" : me?.isShithead ? t("gameover.mine") : "Round over";
  const headlineTone = official
    ? "text-ft-red"
    : me?.isWinner ? "text-ft-gold" : me?.isShithead ? "text-ft-red" : "text-ft-text";

  // Focus the main button when the screen appears (the panel itself for a waiting guest).
  useEffect(() => {
    if (!autoFocus) return;
    // The main button sits in [data-main]; a guest has none and lands on the panel, so Tab reaches Back to lobby and the leave keys.
    (panelRef.current?.querySelector<HTMLElement>("[data-main] button:not([disabled])") ?? panelRef.current)?.focus({ preventScroll: true });
  }, [autoFocus]);

  // Drop the safety timer if the screen goes away first (the next round arrived).
  useEffect(
    () => () => {
      if (safetyTimer.current) clearTimeout(safetyTimer.current);
    },
    [],
  );

  async function runItBack() {
    if (inFlight.current) return;
    inFlight.current = true;
    setRestarting(true);
    setRestartError(null);
    try {
      const res = await fetch(`/api/rooms/${roomId}/start`, { method: "POST" });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setRestartError(res.status === 409 && json.error === "room is not in lobby" ? "A new round is already being dealt" : (json.error ?? "Failed to restart"));
        inFlight.current = false;
        setRestarting(false);
      } else {
        // players is left out: the new round may seat a different roster than the one that just finished.
        track("game_started", { mode: "live", ruleset });
        // The `update` broadcast moves everyone (normally us too). Refreshing as well is the
        // safety net for a missed broadcast: Lobby re-syncs gameId from the new server props.
        // The button stays on "Dealing…" until the next round replaces this screen.
        router.refresh();
        safetyTimer.current = setTimeout(() => {
          inFlight.current = false;
          setRestarting(false);
        }, RESTART_SAFETY_MS);
      }
    } catch {
      setRestartError("Network error — try again");
      inFlight.current = false;
      setRestarting(false);
    }
  }

  return (
    <FeltPage className="fixed inset-0 z-50 flex min-h-0! items-center justify-center bg-ft-shadow/90! p-4">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`flex max-h-full w-full flex-col overflow-y-auto overscroll-contain rounded-[28px] border-[3px] border-ft-ink bg-ft-panel shadow-[0_6px_0_#0d0624] outline-none ${desktop ? "max-w-[480px] gap-4 p-6" : "max-w-[360px] gap-3 p-4"}`}
      >
        <div className="flex flex-col items-center gap-1.5 text-center">
          {official ? (
            <Picture avatar={official.avatar} name={official.name} size={desktop ? 80 : 64} />
          ) : (
            me?.isShithead && <Picture avatar={me.avatar} name={me.name} size={desktop ? 80 : 64} />
          )}
          <h2
            id={titleId}
            className={`font-ft-display font-normal leading-none ${desktop ? "text-[44px]" : "text-[32px]"} ${headlineTone}`}
          >
            {headline}
          </h2>
          {official && (
            <>
              <Stamp tone="cream" className="mt-1 bg-ft-red! px-3! py-1.5! text-[16px]! text-white!">Series over</Stamp>
              <SeriesLetters count={lettersOf(series, official.playerId)} fresh size="md" />
            </>
          )}
        </div>

        <ol aria-label="Final standings" className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((r) => (
            <Row key={r.playerId} row={r} isMe={r.playerId === currentUserId} desktop={desktop} letters={series ? lettersOf(series, r.playerId) : null} />
          ))}
        </ol>

        {restartError && (
          <p role="alert" className={`m-0 rounded-xl border-2 border-ft-ink bg-ft-red px-3 py-2 text-center font-bold text-white ${desktop ? "text-[17px]" : "text-[15px]"}`}>
            {restartError}
          </p>
        )}

        {practice ? (
          <>
            <div data-main className="flex gap-2.5">
              <PillButton variant="primary" className="min-h-12 flex-1" onClick={onPlayAgain}>
                <PlayAgainIcon />
                Play again
              </PillButton>
              {onQuit && (
                <PillButton variant="secondary" className="min-h-12 flex-1" onClick={onQuit}>
                  <QuitIcon />
                  Quit
                </PillButton>
              )}
            </div>
            <PillButton variant="secondary" href="/" className="min-h-12 w-full">
              <HomeIcon />
              Home
            </PillButton>
          </>
        ) : isHost ? (
          <div data-main className="flex">
            <PillButton variant="primary" className="min-h-12 w-full" disabled={restarting} onClick={runItBack}>
              {restarting ? "Dealing…" : seriesOver ? dealLabel(true) : "Run it back"}
            </PillButton>
          </div>
        ) : (
          <p className={`m-0 flex items-center justify-center gap-2 rounded-2xl border-[3px] border-ft-ink bg-ft-hero px-3 py-3 text-center font-bold text-white ${desktop ? "text-[18px]" : "text-[16px]"}`}>
            <span aria-hidden className="size-2 flex-none rounded-full bg-ft-gold motion-safe:animate-pulse" />
            {seriesOver ? "Waiting for the host to start a new series" : "Waiting for the host to deal again"}
          </p>
        )}

        {/* Back to the room's own lobby: same room, same group, nothing ended or deleted. This player only;
            the others keep their game-over screen until they choose. */}
        {!practice && onBackToLobby && (
          <PillButton variant="secondary" className="min-h-12 w-full" onClick={onBackToLobby}>
            Back to lobby
          </PillButton>
        )}

        {/* Leaving is plain navigation (links, so middle-click and keyboard work). A host's Run it back
            still deals leavers in; dropping them from the next round is a follow-up. */}
        {!practice && (
          <div className="flex gap-2.5">
            <PillButton variant="secondary" href="/play" className="min-h-12 flex-1">
              New table
            </PillButton>
            <PillButton variant="secondary" href="/" className="min-h-12 flex-1">
              <HomeIcon />
              Home
            </PillButton>
          </div>
        )}
      </div>
    </FeltPage>
  );
}
