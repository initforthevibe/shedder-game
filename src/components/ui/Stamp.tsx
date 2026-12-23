import { TONE_CLASS, type Tone } from "./tone";
import { STICKER_FONT } from "./stickerFont";

/** Rotated sticker label: upright bold letters, the tilt is on the sticker. Position it with `className`. */
export function Stamp({
  tone = "teal",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-block -rotate-[8deg] whitespace-nowrap rounded-lg border-[3px] border-ft-ink px-4 py-2.5 ${STICKER_FONT} text-[20px] leading-none shadow-[3px_3px_0_#1a1340] ${TONE_CLASS[tone]} ${className ?? ""}`}
    >
      {children}
    </span>
  );
}
