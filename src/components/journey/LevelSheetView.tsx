"use client";

import { useState } from "react";
import { bossEdgeFor, edgeLines } from "@/lib/journey/bossEdge";
import { Sheet } from "@/components/table/Sheet";
import { PillButton } from "@/components/ui/PillButton";
import { rewatchBeat } from "@/lib/journey/beats";
import { activeRulesFor } from "@/lib/game/activeRules";
import type { Star } from "@/lib/journey/difficulty";
import type { JourneyLevel } from "@/lib/journey/levels";
import { opponentLook, speakerLabel } from "@/lib/journey/mystery";
import { unlockedFromJourney } from "@/lib/journey/unlocks";
import { isUnlocked, type JourneyProgress } from "@/lib/journey/progress";
import { backdropFor, tierChanges, tierChoices, unlockHint, type TierChoice } from "@/lib/journey/roadView";
import { ruleSetFor } from "@/lib/journey/tiers";
import { broughtFrom, pickedFor, pickerFor, type PickedState } from "@/lib/journey/powerUpPicker";
import { ZERO_POWER_UPS, type PowerUpCounts, type PowerUpKind } from "@/lib/journey/powerUps";
import { BotPicture, LockIcon, PlayIcon, StarRow } from "./parts";

function TierButton({ choice, selected, onPick }: { choice: TierChoice; selected: boolean; onPick: (s: Star) => void }) {
  const locked = choice.state === "locked";
  const label = choice.state === "earned" ? "Beaten" : choice.state === "open" ? "Open" : `Beat star ${choice.star - 1} first`;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-disabled={locked}
      data-star={choice.star}
      data-tier-state={choice.state}
      onClick={() => {
        if (!locked) onPick(choice.star);
      }}
      className={`flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border-[3px] border-ft-ink px-1.5 py-1.5 text-center font-bold shadow-[2px_3px_0_#1a1340] ${
        locked ? "cursor-not-allowed bg-ft-hero/70 text-white/60" : selected ? "cursor-pointer bg-ft-cream text-ft-ink ring-4 ring-ft-gold" : "cursor-pointer bg-ft-hero text-white"
      }`}
    >
      {locked ? (
        <span className="grid h-[18px] place-items-center">
          <LockIcon size={18} />
        </span>
      ) : (
        <StarRow earned={choice.star} size={18} />
      )}
      <span className="text-[12px] leading-tight">{label}</span>
    </button>
  );
}

/**
 * The level sheet (DEV-594): title and backdrop, the intro line, the three opponents, the rules of
 * the chosen tier and the star tier selector with what each tier changes. A locked level shows what
 * opens it instead of a Play key. Presentational: the container owns the chosen star and starts the game.
 */
export function LevelSheetView({
  level,
  progress,
  star,
  onStar,
  inventory = ZERO_POWER_UPS,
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
  star: Star;
  onStar: (s: Star) => void;
  /** What the player owns and has not spent (DEV-1165); the Bring row offers it. Empty hides the row. */
  inventory?: PowerUpCounts;
  /** Toggles that start on (the style guide shows them pressed); the game always starts with all off. */
  initialOn?: ReadonlySet<PowerUpKind>;
  onPlay: (level: number, star: Star, brought: PowerUpCounts) => void;
  onClose: () => void;
  /** Watch the level's story clip again (DEV-906); shown only for a passed level whose beat has a clip. */
  onWatch?: () => void;
  /** Watch the boss intro again (DEV-762); passed only for a boss this device has already met. */
  onIntro?: () => void;
  desktop?: boolean;
  landscape?: boolean;
}) {
  const unlocked = isUnlocked(level.id, progress);
  const choices = tierChoices(level.id, progress);
  const img = backdropFor(level.id);
  const config = ruleSetFor(level.id, star);
  const rules = config ? activeRulesFor(config) : { cards: [], extras: [], deckNote: null };
  const chips = [...rules.cards.map((c) => `${c.card}: ${c.name}`), ...(rules.deckNote ? [rules.deckNote] : []), ...rules.extras.map((e) => e.name)];
  const changes = tierChanges(level.id, star);
  // A premium character that is not unlocked yet stays a blurred mystery here (never at the table).
  const owned = unlockedFromJourney(progress);
  // The power-ups switched on, for this level and star only: choosing another star starts over, all off.
  const pickKey = `${level.id}-${star}`;
  const [picked, setPicked] = useState<PickedState>({ key: pickKey, on: initialOn ?? new Set() });
  // Another star clears the toggles (and coming back does not restore them).
  const current = pickedFor(picked, pickKey);
  if (current !== picked) setPicked(current);
  const on = current.on;
  const picker = pickerFor(level, star, inventory);
  const toggle = (kind: PowerUpKind) => {
    const next = new Set(on);
    if (!next.delete(kind)) next.add(kind);
    setPicked({ key: pickKey, on: next });
  };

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
          {level.boss && <p className="m-0 mb-2 text-[15px] font-bold text-ft-gold">Boss fight: beat {level.boss} to move on.</p>}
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

        <div>
          <h3 className="m-0 mb-2 font-ft-display text-[17px] font-normal">Choose your stars</h3>
          <div role="radiogroup" aria-label="Star tier" className="flex gap-2">
            {choices.map((c) => (
              <TierButton key={c.star} choice={c} selected={c.star === star && c.state !== "locked"} onPick={onStar} />
            ))}
          </div>
          <ul data-tier-changes className="m-0 mt-3 flex list-disc flex-col gap-1 pl-5 text-[15px] font-semibold leading-snug">
            {changes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>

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

        <div className="sticky bottom-0 -mx-5 bg-ft-panel px-5 pb-2 pt-2">
          {unlocked ? (
            <div className="flex flex-col gap-2">
              {picker.state === "row" && (
                <div data-bring role="group" aria-label="Bring power-ups" className="flex flex-wrap items-center gap-2 pb-1">
                  <span className="font-ft-display text-[17px]">Bring</span>
                  {picker.options.map((o) => (
                    <PillButton key={o.kind} variant="blue" size="sm" aria-pressed={on.has(o.kind)} className="min-h-11" onClick={() => toggle(o.kind)}>
                      {o.label}
                    </PillButton>
                  ))}
                </div>
              )}
              {picker.state === "blocked" && (
                <p data-bring-blocked className="m-0 pb-1 text-[15px] font-bold">
                  {picker.line}
                </p>
              )}
              <PillButton variant="go" size="lg" className="w-full" onClick={() => onPlay(level.id, star, picker.state === "row" ? broughtFrom(inventory, on) : ZERO_POWER_UPS)}>
                Play{star > 1 ? ` at star ${star}` : ""}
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
