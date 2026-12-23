"use client";

import { useState } from "react";
import { bossEdgeFor, edgeLines } from "@/lib/journey/bossEdge";
import { Sheet } from "@/components/table/Sheet";
import { PillButton } from "@/components/ui/PillButton";
import { rewatchBeat } from "@/lib/journey/beats";
import { activeRulesFor } from "@/lib/game/activeRules";
import type { JourneyLevel } from "@/lib/journey/levels";
import { opponentLook, speakerLabel } from "@/lib/journey/mystery";
import { unlockedFromJourney } from "@/lib/journey/unlocks";
import { isUnlocked, type JourneyProgress } from "@/lib/journey/progress";
import { backdropFor, unlockHint } from "@/lib/journey/roadView";
import { ruleSetFor } from "@/lib/journey/tiers";
import { available, challenges, equip, isChallenge, ownedTricks, GRANDMA_SWAP_TIP, TRICKS, type Challenge, type Trick } from "@/lib/journey/tricks";
import { BotPicture, LockIcon, PlayIcon, StarRow } from "./parts";

export function LevelSheetView({
  level,
  progress,
  earned = [],
  offline,
  initialOn,
  onPlay,
  onClose,
  onWatch,
  onIntro,
  desktop = false,
  landscape = false,
}: {
  level: JourneyLevel;
  progress: JourneyProgress;
  earned?: Challenge[];
  offline?: boolean;
  initialOn?: ReadonlySet<Trick>;
  onPlay: (level: number, brought: Trick[]) => void;
  onClose: () => void;
  /** Watch the level's story clip again (DEV-906); shown only for a passed level whose beat has a clip. */
  onWatch?: () => void;
  /** Watch the boss intro again (DEV-762); passed only for a boss this device has already met. */
  onIntro?: () => void;
  desktop?: boolean;
  landscape?: boolean;
}) {
  const unlocked = isUnlocked(level.id, progress);
  const star = 1; // New attempts always use this level’s base rules.
  const img = backdropFor(level.id);
  const config = ruleSetFor(level.id, star);
  const rules = config ? activeRulesFor(config) : { cards: [], extras: [], deckNote: null };
  const chips = [...rules.cards.map((c) => `${c.card}: ${c.name}`), ...(rules.deckNote ? [rules.deckNote] : []), ...rules.extras.map((e) => e.name)];
  // A premium character that is not unlocked yet stays a blurred mystery here (never at the table).
  const owned = unlockedFromJourney(progress);
  const options = available(level, ownedTricks(progress, earned));
  const [on, setOn] = useState<Trick[]>(() => initialOn ? [...initialOn] : level.boss ? ["startJokers", "blockers"] : []);
  const selected = equip(on, options);
  const toggle = (kind: Trick) => setOn(selected.includes(kind) ? selected.filter(k => k !== kind) : equip([...selected, kind], options));

  return (
    <Sheet title={`Level ${level.id}: ${level.title}`} contentKey={`journey-${level.id}`} onClose={onClose} desktop={desktop} landscape={landscape}>
      <div className="flex flex-col gap-4 px-5 pb-3 pt-1">
        <div className="relative h-24 flex-none overflow-hidden rounded-2xl border-[3px] border-ft-ink bg-ft-hero">
          {img && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt="" className={`h-full w-full object-cover ${unlocked ? "opacity-80" : "opacity-35 grayscale"}`} />
          )}
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ft-felt/80 to-transparent" />
          <p className="absolute bottom-2 left-3 m-0 font-ft-display text-[20px] leading-none text-white" style={{ textShadow: "0 2px 0 #1a1340" }}>
            {level.rulesLine}
          </p>
        </div>

        {!unlocked && (
          <p role="status" className="m-0 flex items-center gap-2.5 rounded-2xl border-[3px] border-ft-ink bg-ft-hero px-3.5 py-3 text-[16px] font-bold text-white">
            <LockIcon size={26} />
            {unlockHint(level.id, progress)}
          </p>
        )}

        <figure className="m-0 rounded-2xl border-[3px] border-ft-ink bg-ft-cream px-3.5 py-3 text-ft-ink">
          <blockquote className="m-0 text-[16px] font-bold leading-snug">&ldquo;{level.intro.text}&rdquo;</blockquote>
          <figcaption className="mt-1 text-[13px] font-extrabold uppercase tracking-[0.06em] opacity-70">{speakerLabel(level, level.intro.speaker, owned)}</figcaption>
        </figure>

        <div>
          <h3 className="m-0 mb-2 font-ft-display text-[17px] font-normal">{level.boss ? `1v1 against ${level.boss}` : "Your opponents"}</h3>
          {level.boss && <p className="m-0 mb-2 text-[15px] font-bold text-ft-gold">Beat {level.boss} to move on. Boss fights are unranked.</p>}
          {level.boss &&
            edgeLines(level.boss, bossEdgeFor(level, star)).map((line) => (
              <p key={line} data-boss-edge className="m-0 mb-2 rounded-xl border-2 border-ft-ink bg-ft-red/90 px-3 py-1.5 text-[14px] font-bold leading-snug text-white">
                {line}
              </p>
            ))}
          <ul className={`m-0 flex list-none gap-2 p-0 ${level.opponents.length === 1 ? "justify-center" : "justify-between"}`}>
            {level.opponents.map((bot, i) => {
              const look = opponentLook(bot, owned);
              return (
                <li key={`${bot.id}-${i}`} data-mystery={look.mystery || undefined} className="flex w-[30%] flex-col items-center gap-1 text-center text-[13px] font-extrabold leading-tight">
                  <BotPicture src={`/avatars/${bot.avatar}.webp`} name="" size={52} mystery={look.mystery} />
                  <span>{look.name}</span>
                </li>
              );
            })}
          </ul>
        </div>

        {!level.boss && (
          <section aria-label="How to earn stars">
            <h3 className="m-0 mb-2 font-ft-display text-[17px] font-normal">Avoid last place to pass</h3>
            <ul className="m-0 grid list-none gap-2 p-0 text-[15px] font-bold">
              {(["Pass using a Trick", "Pass without Tricks", "Win without Tricks"] as const).map((line, i) => (
                <li key={line} className="flex items-center gap-3">
                  <StarRow earned={i + 1} size={16} />
                  {line}
                </li>
              ))}
            </ul>
            <p className="mb-0 mt-2 text-sm">A Starting Joker counts only if it changes your hand.</p>
          </section>
        )}

        {chips.length > 0 && (
          <div>
            <h3 className="m-0 mb-2 font-ft-display text-[17px] font-normal">Special cards at this table</h3>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {chips.map((chip) => (
                <li key={chip} className="rounded-full border-2 border-ft-ink bg-ft-hero px-2.5 py-1 text-[13px] font-bold text-white">
                  {chip}
                </li>
              ))}
            </ul>
          </div>
        )}

        {unlocked && (
          <section aria-label="Equip Tricks" className="grid gap-2">
            <h3 className="m-0 font-ft-display text-[17px]">Tricks · {selected.length}/2 equipped</h3>
            <p className="m-0 text-sm">Keep each Trick forever. Use each once per game.{level.boss ? " Swap the boss defaults below." : " Using one limits a pass to one star."}</p>
            {offline && <p role="status">Challenge sync unavailable. Reconnect to sync your Tricks.</p>}
            {options.map(k => (
              <button key={k} type="button" aria-pressed={selected.includes(k)} onClick={() => toggle(k)}
                disabled={selected.length === 2 && !selected.includes(k)}
                className="rounded-xl border-2 border-ft-ink bg-ft-hero p-3 text-left text-white aria-pressed:bg-ft-gold aria-pressed:text-ft-ink disabled:opacity-60">
                <strong>{selected.includes(k) ? "✓ " : "+ "}{TRICKS[k][0]}</strong>
                <span className="block text-sm">{TRICKS[k][1]}</span>
                {k === "swap" && selected.includes(k) && <span className="block text-sm italic">{GRANDMA_SWAP_TIP}</span>}
              </button>
            ))}
            {Object.keys(challenges).filter(isChallenge).filter(k => !earned.includes(k)).map(k => (
              <p key={k} className="m-0 text-sm">Unlock {TRICKS[k][0]} · {challenges[k]}</p>
            ))}
          </section>
        )}
        <div className="sticky bottom-0 -mx-5 bg-ft-panel px-5 pb-2 pt-2">
          {unlocked ? (
            <div className="flex flex-col gap-2">
              <PillButton variant="go" size="lg" className="w-full" onClick={() => onPlay(level.id, selected)}>
                Play{selected.length ? " · " + selected.length + (selected.length === 1 ? " Trick" : " Tricks") : ""}
              </PillButton>
              {onWatch && rewatchBeat(level.id, progress) && (
                <PillButton variant="secondary" size="lg" className="w-full" onClick={onWatch}>
                  <PlayIcon size={16} /> Watch again
                </PillButton>
              )}
              {onIntro && (
                <PillButton variant="secondary" size="lg" className="w-full" onClick={onIntro}>
                  <PlayIcon size={16} /> Boss intro
                </PillButton>
              )}
            </div>
          ) : (
            <PillButton variant="secondary" size="lg" className="w-full" onClick={onClose}>
              Back to the road
            </PillButton>
          )}
        </div>
      </div>
    </Sheet>
  );
}
