"use client";

import { useEffect, useState } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { SoundSettings } from "@/components/account/SoundSettings";
import { MenuSheet } from "@/components/table/MenuSheet";
import { Confetti } from "@/components/table/moments/ConfettiOverlay";
import { Showdown, ShowdownAnnouncer, type ShowdownPhase } from "@/components/table/moments/ShowdownOverlay";
import {
  SHOWDOWN_PAYOFF_MS,
  SHOWDOWN_SUSPENSE_MS,
  type ShowdownResult,
} from "@/components/table/moments/showdown";
import {
  armAudioUnlock,
  playBlip,
  playDrumRoll,
  playFanfare,
  playSadTrombone,
  playMomentSound,
  playPartyBlower,
  playShitheadReveal,
  playWrongCard,
  warmMomentSound,
  warmPartyBlower,
  warmShitheadReveal,
  warmWrongCard,
} from "@/lib/game/sound";
import { useSound } from "@/lib/game/soundPref";

const CARD = { id: "q", rank: "Q", suit: "H" } as const;

/**
 * The last mystery card showdown on a felt-sized frame, played from buttons (about 4.7 seconds:
 * 2.5 of build-up, 2.2 of pay-off), plus a row to hear each sound on its own. Sounds follow the
 * Sound switch below, which is the same per-device switch as the table menu.
 */
export function ShowdownStates() {
  const [run, setRun] = useState<{ id: number; result: ShowdownResult; who: string } | null>(null);
  const [phase, setPhase] = useState<ShowdownPhase>("suspense");
  const [confetti, setConfetti] = useState<number | null>(null);
  const [sound, setSound] = useSound();
  // A sound never creates the audio context itself: the first tap on this page does.
  useEffect(() => armAudioUnlock(), []);
  const [stopRoll, setStopRoll] = useState<(() => void) | null>(null);

  const runId = run?.id ?? null;
  const celebrate = run?.result === "out" && run.who === "you";
  useEffect(() => {
    if (runId === null) return;
    const toPayoff = setTimeout(() => {
      setPhase("payoff");
      if (celebrate) setConfetti(runId);
    }, SHOWDOWN_SUSPENSE_MS);
    const end = setTimeout(() => setRun(null), SHOWDOWN_SUSPENSE_MS + SHOWDOWN_PAYOFF_MS);
    return () => {
      clearTimeout(toPayoff);
      clearTimeout(end);
    };
  }, [runId, celebrate]);

  function play(result: ShowdownResult, who: string) {
    setPhase("suspense");
    setRun((prev) => ({ id: (prev?.id ?? 0) + 1, result, who }));
  }

  return (
    <div className="flex flex-col gap-6" data-testid="showdown-states">
      <div className="flex flex-wrap gap-3">
        <PillButton variant="primary" size="md" onClick={() => play("out", "you")}>
          Play showdown: out
        </PillButton>
        <PillButton variant="secondary" size="md" onClick={() => play("eat", "you")}>
          Play showdown: eat
        </PillButton>
        <PillButton variant="secondary" size="md" onClick={() => play("out", "Mara")}>
          Play showdown: Mara out
        </PillButton>
        <PillButton variant="secondary" size="md" onClick={() => play("eat", "Mara")}>
          Play showdown: Mara eats
        </PillButton>
      </div>
      <div className="relative h-[304px] w-[320px] overflow-hidden rounded-[44px] border-[3px] border-ft-ink bg-ft-panel shadow-[0_6px_0_#0d0624]">
        {run && <Showdown key={run.id} who={run.who} card={CARD} result={run.result} position="bottom" phase={phase} />}
      </div>
      <ShowdownAnnouncer view={run ? { who: run.who, result: run.result, phase } : null} />
      {confetti !== null && <Confetti key={confetti} onDone={() => setConfetti(null)} />}
      <div className="flex flex-col items-start gap-2 font-ft-body text-[14px] text-ft-text" data-testid="sound-test">
        <span>Sound test (follows the switch; the first tap on the page unlocks audio):</span>
        <div className="flex flex-wrap gap-3">
          <PillButton variant="secondary" size="md" onClick={() => { stopRoll?.(); setStopRoll(() => playDrumRoll(SHOWDOWN_SUSPENSE_MS)); }}>
            Drum roll
          </PillButton>
          <PillButton variant="secondary" size="md" onClick={() => playFanfare()}>Fanfare (party blower stand-in)</PillButton>
          <PillButton variant="secondary" size="md" onClick={() => playSadTrombone()}>Sad trombone</PillButton>
          <PillButton
            variant="secondary"
            size="md"
            onClick={() => {
              warmWrongCard();
              playWrongCard();
            }}
          >
            Wrong card
          </PillButton>
          <PillButton
            variant="secondary"
            size="md"
            onClick={() => {
              warmShitheadReveal();
              playShitheadReveal();
            }}
          >
            Shithead reveal
          </PillButton>
          <PillButton
            variant="secondary"
            size="md"
            onClick={() => {
              warmPartyBlower();
              playPartyBlower();
            }}
          >
            Party blower
          </PillButton>
          {(
            [
              ["boom", "Boom (joker, watched wrong card)"],
              ["faaah", "Faaah (wrong card)"],
              ["wow", "Wow (burn, first 1.5 s)"],
              ["swiper", "Swiper (someone takes the pile)"],
              ["nominate", "Nominate (ace, first 3 s)"],
              ["correct", "Correct (mystery card)"],
              ["cricket", "Cricket (5 s left)"],
              ["knock", "Knock (last card announced)"],
              ["tap", "Tap (a card lands)"],
              ["click", "Click (opening a menu)"],
              ["slam", "Table slam (last-card reveal, first 1.2 s)"],
            ] as const
          ).map(([id, label]) => (
            <PillButton
              key={id}
              variant="secondary"
              size="md"
              onClick={() => {
                void warmMomentSound(id);
                playMomentSound(id);
              }}
            >
              {label}
            </PillButton>
          ))}
          <PillButton variant="secondary" size="md" onClick={() => playBlip()}>Blip</PillButton>
          <PillButton
            variant="secondary"
            size="md"
            onClick={() => {
              const next = !sound;
              setSound(next);
              if (next) playBlip();
            }}
          >
            Sound: {sound ? "on" : "off"}
          </PillButton>
        </div>
        <span>Account page, Sound section (same switches as the table menu; per device):</span>
        <div className="w-full max-w-[34rem] rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624]">
          <SoundSettings />
        </div>
        <span>Table menu with the master Sound switch and the two group switches (shown while Sound is on):</span>
        <div className="w-full max-w-[34rem] rounded-[24px] border-[3px] border-ft-ink bg-ft-felt py-3 shadow-[5px_6px_0_#0d0624]">
          <MenuSheet isPractice roomCode={undefined} onRules={() => {}} onPlayAgain={() => {}} onQuit={() => {}} />
        </div>
      </div>
    </div>
  );
}
