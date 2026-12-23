"use client";

/**
 * The host of the stop you just arrived at greets you (DEV-767): one cream sticker balloon at the foot of
 * the road with the speaker's name and the level's intro line. Tap it to close. A polite status region, so a
 * screen reader hears it once; it never blocks the road above it.
 */
export function RoadGreeting({ speaker, text, onDone }: { speaker: string; text: string; onDone: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4" role="status" aria-live="polite">
      <button
        type="button"
        onClick={onDone}
        aria-label={`${speaker} says: ${text} Tap to close.`}
        className="pointer-events-auto relative w-full max-w-[428px] cursor-pointer rounded-[22px] border-4 border-ft-ink bg-ft-cream px-4 pb-3.5 pt-3 text-left text-ft-ink shadow-[0_6px_0_#1a1340]"
      >
        <b className="mb-0.5 block font-ft-display text-[18px] font-normal leading-tight text-[#b3541e]">{speaker}</b>
        <span className="block text-[15px] font-bold leading-snug">{text}</span>
        <span aria-hidden className="absolute -top-[13px] left-[88px] h-[22px] w-[22px] rotate-45 border-l-4 border-t-4 border-ft-ink bg-ft-cream" />
      </button>
    </div>
  );
}
