"use client";

import { PillButton } from "@/components/ui/PillButton";
import { SoundGroupSwitches } from "@/components/ui/SoundGroupSwitches";
import { playBlip } from "@/lib/game/sound";
import { useSound } from "@/lib/game/soundPref";
import { resetTips, setTipsOn, useTips } from "@/lib/game/tips/tipsPref";
import { FeltSwitch } from "@/components/ui/FeltSwitch";


/**
 * Menu sheet body: Rules, the Sound switch (per device, a blip plays when it goes on) with the Reminders and Effects switches under it while Sound is on, the Tips switch (first-time tips, per device) with "Show tips again" once any were seen; the Table skin picker (signed in); in practice the "Unranked · Practice" badge with
 * New game and Quit (each only when provided); in a live room, the room code.
 */
export function MenuSheet({
  isPractice,
  roomCode,
  onRules,
  onPlayAgain,
  onQuit,
  extra,
  tableSkin,
}: {
  isPractice: boolean;
  roomCode?: string;
  onRules: () => void;
  onPlayAgain?: () => void;
  onQuit?: () => void;
  /** Rows under the Tips switch (a league room's Rail chat switch). */
  extra?: React.ReactNode;
  /** The table skin picker (DEV-1009), only for a signed-in player. */
  tableSkin?: React.ReactNode;
}) {
  const [sound, setSound] = useSound();
  const tips = useTips();
  const tipsSeen = tips.seen.size > 0 || tips.tour;
  return (
    <div className="flex flex-col gap-3 px-5 pb-2 pt-1">
      {isPractice ? (
        <span className="self-center rounded-full border-2 border-ft-ink bg-ft-gold px-3 py-0.5 text-[13px] font-extrabold text-ft-ink shadow-[2px_2px_0_#1a1340]">
          Unranked · Practice
        </span>
      ) : roomCode ? (
        <p className="text-center text-[15px] font-bold text-ft-text/85">
          Room code <span className="font-ft-display text-[19px] tracking-[0.06em] text-ft-gold">{roomCode}</span>
        </p>
      ) : null}
      <PillButton variant="secondary" size="md" className="w-full" onClick={onRules}>
        Rules
      </PillButton>
      <FeltSwitch
        label="Sound"
        on={sound}
        onToggle={() => {
          const next = !sound;
          setSound(next);
          if (next) playBlip();
        }}
      />
      {sound && <SoundGroupSwitches tone="table" />}
      <FeltSwitch label="Tips" on={tips.on} onToggle={() => setTipsOn(!tips.on)} />
      {tipsSeen && (
        <PillButton variant="secondary" size="sm" className="self-center" onClick={resetTips}>
          Show tips again
        </PillButton>
      )}
      {tableSkin}
      {extra}
      {isPractice && (onPlayAgain || onQuit) && (
        <div className="flex gap-3">
          {onPlayAgain && (
            <PillButton variant="primary" size="md" className="flex-1" onClick={onPlayAgain}>
              New game
            </PillButton>
          )}
          {onQuit && (
            <PillButton variant="secondary" size="md" className="flex-1" onClick={onQuit}>
              Quit
            </PillButton>
          )}
        </div>
      )}
    </div>
  );
}
