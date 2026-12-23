import Link from "next/link";
import type { RulesChapter } from "@/lib/rulesChapters";
import { parseCard } from "./card";
import { TONE_CLASS } from "./tone";

/** Index card for a rules chapter: rank and suit top-left, title centred. Links to `/rules#<slug>`. */
export function RulesCard({ chapter, index }: { chapter: RulesChapter; index: number }) {
  const { rank, suit } = parseCard(chapter.card);
  const odd = index % 2 === 0; // first card is "odd" (1st) in the mockup's :nth-child terms
  const tilt = odd ? "-rotate-3" : "rotate-[2.5deg] translate-y-[10px]";
  const lift = odd
    ? "motion-safe:hover:-translate-y-4 motion-safe:hover:rotate-0"
    : "motion-safe:hover:-translate-y-[6px] motion-safe:hover:rotate-0";

  return (
    <Link
      href={`/rules#${chapter.slug}`}
      className={`relative block h-[198px] w-[138px] flex-none rounded-2xl border-[3px] border-ft-ink p-3 shadow-[5px_6px_0_#0d0624] transition-transform duration-200 ease-out hover:z-[2] focus-visible:z-[2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ft-gold ${TONE_CLASS[chapter.tone]} ${tilt} ${lift}`}
    >
      <span className="block font-ft-display text-[22px] leading-[0.95]">
        {rank}
        <br />
        {suit}
      </span>
      <span className="absolute inset-x-[10px] top-1/2 -translate-y-1/2 text-center font-ft-display text-[21px] leading-[1.05]">
        {chapter.title}
      </span>
    </Link>
  );
}
