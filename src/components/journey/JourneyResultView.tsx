"use client";

import { useEffect, useId, useRef } from "react";
import { FeltPage } from "@/components/ui/FeltPage";
import { PillButton } from "@/components/ui/PillButton";
import { Stamp } from "@/components/ui/Stamp";
import { beatFor } from "@/lib/journey/beats";
import type { JourneyResult } from "@/lib/journey/result";
import { powerUpsLine } from "@/lib/journey/powerUps";
import { REWARD_INFO } from "@/lib/journey/rewards";
import { ordinal } from "@/lib/ordinal";
import { BotPicture, StarRow } from "./parts";

function RewardCard({ id }: { id: keyof typeof REWARD_INFO }) {
  const info = REWARD_INFO[id];
  const ring = info.kind === "badge" ? "border-ft-ink" : info.kind === "legendary" ? "border-ft-gold" : "border-ft-pink";
  return (
    <li
      data-reward={id}
      className="flex items-center gap-3 rounded-2xl border-[3px] border-ft-ink bg-ft-hero px-3 py-2.5 text-white shadow-[2px_3px_0_#1a1340]"
    >
      <span className={`grid size-[72px] flex-none place-items-center overflow-hidden rounded-full border-4 bg-ft-felt ${ring}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={info.image} alt="" className={`h-full w-full ${info.kind === "badge" ? "object-contain p-1" : "ft-mystery-reveal object-cover"}`} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <Stamp tone="gold" className="-rotate-3! px-2! py-1! text-[13px]! shadow-[2px_2px_0_#1a1340]!">
          Reward unlocked
        </Stamp>
        <span className="font-ft-display text-[22px] leading-none">{info.name}</span>
        <span className="text-[14px] font-bold leading-tight opacity-90">
          {info.line} Added to your collection.
        </span>
      </span>
    </li>
  );
}

/**
 * The journey result screen (DEV-594): replaces the practice game-over for a journey level. Won: the
 * outro line, the stars now earned, rewards unlocked, Continue (gold, the main key, goes to the map) and Retry at a higher
 * star. There is no Next level (DEV-906): a pass always goes back to the map, where the mist lifts, the story
 * beat plays and you walk on; on a first pass with a beat a line says so. Passed (DEV-713, a soft level cleared
 * without finishing first): the same, titled "Level passed!" with a friendly line in place of the outro. Not won:
 * a short kind line, Try again (cream, starts the level again at once) and Quit (back to the map). A modal dialog like the table's game-over; focus lands on the
 * main key.
 */
export function JourneyResultView({
  result,
  onRetry,
  onRoad,
  autoFocus = true,
  desktop = false,
  seriesLine,
}: {
  result: JourneyResult;
  onRetry?: () => void;
  onRoad: () => void;
  autoFocus?: boolean;
  desktop?: boolean;
  /** A series level (DEV-714): the final series score, e.g. "Series 2 - 1: You 2 - 1 Harambe". */
  seriesLine?: string;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const { won, level } = result;
  const beatWaits = result.firstPass && beatFor(level.id) !== null;
  const newPowerUps = powerUpsLine(result.newPowerUps);
  const speakerBot = result.outro ? level.opponents.find((b) => b.name === result.outro?.speaker) : undefined;

  useEffect(() => {
    if (!autoFocus) return;
    (panelRef.current?.querySelector<HTMLElement>("[data-main] button:not([disabled]), [data-main] a") ?? panelRef.current)?.focus({ preventScroll: true });
  }, [autoFocus]);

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
          <p className="m-0 text-[13px] font-extrabold uppercase tracking-[0.08em] opacity-80">
            Level {level.id}: {level.title}
          </p>
          <h2 id={titleId} className={`m-0 font-ft-display font-normal leading-none ${desktop ? "text-[44px]" : "text-[34px]"} ${won ? "text-ft-gold" : "text-ft-text"}`}>
            {result.roadsEnd ? "You finished the road!" : result.passedOnly ? "Level passed!" : won ? "Level beaten!" : "Not this time"}
          </h2>
          {seriesLine && (
            <p data-series-line className="m-0 text-[15px] font-extrabold">
              {seriesLine}
            </p>
          )}
          {won && (
            <div className="mt-1 flex items-center gap-2">
              <StarRow earned={result.bestStar} size={desktop ? 40 : 34} gap="gap-1" />
              {result.improved && (
                <Stamp tone="teal" className="-rotate-6! px-2! py-1! text-[14px]!">
                  {result.bestStar === 1 && result.nextLevel !== null ? "Level open" : "New star"}
                </Stamp>
              )}
            </div>
          )}
          {won && (
            <p className="m-0 text-[14px] font-bold opacity-80">
              {result.passedOnly ? `Passed in ${ordinal(result.place)} place at star ${result.star}` : `Played at star ${result.star}`}
            </p>
          )}
        </div>

        {won && result.outro && (
          <figure className="m-0 flex items-center gap-3 rounded-2xl border-[3px] border-ft-ink bg-ft-cream px-3 py-2.5 text-ft-ink">
            {speakerBot && <BotPicture src={`/avatars/${speakerBot.avatar}.webp`} name="" size={48} />}
            <div className="min-w-0">
              <blockquote className="m-0 text-[15px] font-bold leading-snug">&ldquo;{result.outro.text}&rdquo;</blockquote>
              <figcaption className="mt-0.5 text-[12px] font-extrabold uppercase tracking-[0.06em] opacity-70">{result.outro.speaker}</figcaption>
            </div>
          </figure>
        )}

        {result.passedLine && (
          <p data-passed className="m-0 rounded-2xl border-[3px] border-ft-ink bg-ft-cream px-3.5 py-3 text-center text-[16px] font-bold text-ft-ink">
            {result.passedLine}
          </p>
        )}

        {!won && result.lostLine && (
          <p className="m-0 rounded-2xl border-[3px] border-ft-ink bg-ft-hero px-3.5 py-3 text-center text-[16px] font-bold text-white">{result.lostLine}</p>
        )}

        {result.rewards.length > 0 && (
          <ul aria-label="Rewards unlocked" className="m-0 flex list-none flex-col gap-2 p-0">
            {result.rewards.map((id) => (
              <RewardCard key={id} id={id} />
            ))}
          </ul>
        )}

        {newPowerUps && (
          <p
            data-new-power-ups
            className="m-0 rounded-2xl border-[3px] border-ft-ink bg-ft-hero px-3.5 py-2.5 text-center text-[16px] font-extrabold text-ft-gold shadow-[2px_3px_0_#1a1340]"
          >
            {newPowerUps}
          </p>
        )}

        {beatWaits && (
          <p data-beat-hint className="m-0 text-center text-[15px] font-bold">
            The next stop is open. Continue to the map: Grandma has news for you.
          </p>
        )}

        {won ? (
          <>
            <div data-main className="flex">
              <PillButton variant="primary" className="min-h-12 w-full" onClick={onRoad}>
                Continue
              </PillButton>
            </div>
            {onRetry && result.retryStar !== null && (
              <PillButton variant="secondary" className="min-h-12 w-full" onClick={onRetry}>
                Try star {result.retryStar}
              </PillButton>
            )}
          </>
        ) : (
          <>
            <div data-main className="flex">
              <PillButton variant="secondary" className="min-h-12 w-full" onClick={onRetry}>
                Try again
              </PillButton>
            </div>
            <button
              type="button"
              data-quit
              onClick={onRoad}
              className="min-h-11 w-full cursor-pointer rounded-full bg-transparent px-4 text-[16px] font-extrabold text-ft-text underline underline-offset-4 opacity-90 hover:opacity-100"
            >
              Quit
            </button>
          </>
        )}
      </div>
    </FeltPage>
  );
}
