import { PATTERN_CLASS, TONE_CLASS, type Pattern, type Tone } from "./tone";

/** Sticker tile: chunky ink border, hard shadow, lifts on hover. */
export function Tile({
  title,
  titleAs = "div",
  caption,
  sub,
  tone = "panel",
  pattern,
  className,
  children,
}: {
  title?: string;
  titleAs?: "div" | "h3" | "h4";
  caption?: string;
  sub?: string;
  tone?: Tone;
  pattern?: Pattern;
  className?: string;
  children?: React.ReactNode;
}) {
  const classes = [
    "relative flex flex-col overflow-hidden rounded-[24px] border-[3px] border-ft-ink",
    "shadow-[5px_6px_0_#0d0624] transition-[transform,box-shadow] duration-200 ease-out",
    "motion-safe:hover:-translate-y-1 motion-safe:hover:shadow-[8px_11px_0_#0d0624]",
    TONE_CLASS[tone],
    pattern ? PATTERN_CLASS[pattern] : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const Title = titleAs;

  return (
    <div className={classes}>
      {title && (
        <Title className="relative z-[1] px-[22px] pt-5 font-ft-display text-[26px] font-normal leading-none">
          {title}
        </Title>
      )}
      <div className="relative z-[1] grid flex-1 place-items-center px-[18px] pt-[18px]">
        {children}
      </div>
      {(caption || sub) && (
        <div className="relative z-[1] px-[22px] pb-5 pt-3 text-center font-ft-body text-[18px] font-bold leading-tight">
          {caption}
          {sub && (
            <small className="mt-[3px] block text-[14px] font-medium opacity-75">{sub}</small>
          )}
        </div>
      )}
    </div>
  );
}
