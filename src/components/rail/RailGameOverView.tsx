"use client";

import { useCopy } from "@/lib/copy/useCleanCopy";
import { avatarUrl } from "@/lib/avatars";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { FeltPage } from "@/components/ui/FeltPage";
import { PillButton } from "@/components/ui/PillButton";
import { Stamp } from "@/components/ui/Stamp";
import { standings, type Standing, type StandingsPlayer } from "@/components/table/standings";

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

function Row({ row }: { row: Standing }) {
  const { t } = useCopy();
  const tone = row.isWinner ? "bg-ft-gold text-ft-ink" : row.isShithead ? "bg-ft-red text-white" : "bg-ft-hero text-white";
  return (
    <li className={`flex min-h-[52px] items-center gap-2.5 rounded-2xl border-[3px] border-ft-ink px-2.5 py-1.5 shadow-[2px_3px_0_#1a1340] ${tone}`}>
      <span aria-hidden className="w-5 flex-none text-center font-ft-display text-[18px]">{row.position}</span>
      <Picture avatar={row.avatar} name={row.name} size={36} />
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span className="max-w-full truncate font-ft-display text-[18px] leading-tight">{row.name}</span>
        {row.isShithead && (
          <Stamp tone="cream" className="mt-0.5 -rotate-3! px-1.5! py-[3px]! text-[12px]! shadow-[2px_2px_0_#1a1340]!">
            {t("gameover.badge")}
          </Stamp>
        )}
      </span>
      <span className="flex-none text-right font-ft-display text-[20px] leading-none">
        +{row.points}
        <span className="sr-only"> points</span>
      </span>
    </li>
  );
}

/**
 * The game-over panel for someone on the rail (DEV-600): the standings from `finishedOrder` with
 * league points and a Back to league link. No run-it-back, no lobby: a spectator has no say in the
 * table. When this table dealt a new game, a gold Watch key opens it. A modal over the dark table,
 * like the players' screen; the caller makes the table behind it inert.
 */
export function RailGameOverView({
  finishedOrder,
  players,
  leagueHref,
  nextGameHref = null,
  inline = false,
}: {
  finishedOrder: readonly string[];
  players: readonly StandingsPlayer[];
  leagueHref: string;
  nextGameHref?: string | null;
  /** Not fixed to the window (the style guide draws it in a frame). */
  inline?: boolean;
}) {
  const rows = standings(finishedOrder, players);
  return (
    <FeltPage className={`${inline ? "absolute" : "fixed"} inset-0 z-50 flex min-h-0! items-center justify-center bg-ft-shadow/90! p-4`}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rail-over-title"
        className="flex max-h-full w-full max-w-[360px] flex-col gap-3 overflow-y-auto overscroll-contain rounded-[28px] border-[3px] border-ft-ink bg-ft-panel p-4 shadow-[0_6px_0_#0d0624]"
      >
        <div className="flex flex-col items-center gap-1 text-center">
          <h2 id="rail-over-title" className="font-ft-display text-[28px] leading-none text-ft-text">Round over</h2>
          <p className="text-[14px] font-bold text-ft-text/80">The game you were watching has finished.</p>
        </div>
        <ol className="flex list-none flex-col gap-2 p-0">
          {rows.map((r) => (
            <Row key={r.playerId} row={r} />
          ))}
        </ol>
        <div className="flex flex-col gap-2">
          {nextGameHref && (
            <PillButton href={nextGameHref} variant="primary" className="w-full">
              Watch the next game
            </PillButton>
          )}
          <PillButton href={leagueHref} variant={nextGameHref ? "secondary" : "primary"} className="w-full">
            Back to league
          </PillButton>
        </div>
      </div>
    </FeltPage>
  );
}
