import { AvatarRing } from "@/components/ui/AvatarRing";
import { PillButton } from "@/components/ui/PillButton";
import { MYSTERY_NAME } from "@/lib/avatarMystery";
import { SectionHead } from "./BentoSection";

/**
 * Homepage teaser for Story Mode (the journey, "Grandma's Deck"). Owner direction 2026-12-03
 * (DEV-1238): spark curiosity, tell the hero's journey, never show the map or name a boss.
 * The only character shown by name is Grandma (she is who sends you); the adversaries are the
 * mystery pictures, blurred and nameless. Owner copy 2026-12-04 (DEV-1257): the deck was stolen
 * (a royal prince's gift), you gather clues along the way and face the thief. The picture is Grandma's
 * kitchen with the Golden Box on the table (`public/journey/home-golden-box.webp`, DEV-1266).
 * It says plainly that the journey needs a free account (practice does not).
 */

/**
 * The adversaries row: the legendary and mythic characters, shown as mystery pictures (blurred, no
 * names, neutral alt: owner request 2026-11-20). They are premium characters (`isPremiumAvatar`); a
 * test keeps these four equal to that list.
 */
export const PRIZES = [
  { key: "cardshark", bg: "#3f9a98" },
  { key: "reaper", bg: "#466ee0" },
  { key: "lordshithead", bg: "#ff8fc0" },
  { key: "goose", bg: "#f9c22e" },
] as const;

/**
 * The three beats of the hero's journey: the call, the road, the return (owner copy 2026-12-04,
 * DEV-1257: the stolen deck, the clues, the thief).
 */
const BEATS = [
  {
    n: "I",
    title: "The stolen deck",
    body: "Grandma's favourite deck of cards is gone. A royal prince gave it to her long ago, and somebody took it.",
  },
  {
    n: "II",
    title: "Clues along the way",
    body: "An arduous journey, table after table. Every stop has its own rules and an adversary who knows something. Beat them and they talk.",
  },
  {
    n: "III",
    title: "Face the thief",
    body: "The trail ends at the last table, with whoever took the deck. They won't hand it back without a game.",
  },
] as const;

export function JourneySection() {
  return (
    <section id="journey" className="mx-auto max-w-[1180px] scroll-mt-4 px-4 pb-[30px] pt-16 min-[900px]:px-[34px]">
      <SectionHead title="Story Mode" sub="Grandma's Deck: a journey to win back her favourite cards." />
      <div className="ft-pat-stripes relative overflow-hidden rounded-[32px] border-[3px] border-ft-ink bg-ft-panel px-5 py-8 shadow-[5px_6px_0_#0d0624] min-[900px]:px-10 min-[900px]:py-10">
        <div className="grid items-center gap-8 min-[900px]:grid-cols-[.9fr_1.1fr]">
          {/* Grandma's kitchen with her Golden Box on the table (clay render from the art bible's object sheet, DEV-1266). */}
          <figure className="relative m-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/journey/home-golden-box.webp"
              alt="Grandma's golden card box on her kitchen table, where the journey starts"
              loading="lazy"
              decoding="async"
              className="aspect-[4/5] w-full rounded-[24px] border-[3px] border-ft-ink object-cover shadow-[4px_5px_0_#0d0624]"
            />
            {/* Phones: Grandma and her line sit under the picture so the box stays in view; from 900px they overlay its foot. */}
            <div className="relative mt-4 flex items-end gap-3 min-[900px]:absolute min-[900px]:bottom-4 min-[900px]:left-4 min-[900px]:right-4 min-[900px]:mt-0">
              <AvatarRing src="/avatars/grandma.webp" alt="Grandma" size={88} bg="#ff8fc0" lazy className="flex-none" />
              <figcaption className="relative mb-2 rounded-[18px] border-[3px] border-ft-ink bg-ft-cream px-4 py-2.5 text-left text-[16px] font-bold leading-snug text-ft-ink shadow-[3px_4px_0_#0d0624]">
                Please find my deck of cards, sweetie. They&apos;re my absolute favourites. A royal prince gave them to me when I was high at a festival.
              </figcaption>
            </div>
          </figure>

          <div>
            <ol className="m-0 list-none space-y-5 p-0">
              {BEATS.map((b) => (
                <li key={b.n} className="flex gap-4">
                  <span
                    aria-hidden="true"
                    className="flex h-11 w-11 flex-none items-center justify-center rounded-full border-[3px] border-ft-ink bg-ft-gold font-ft-display text-[18px] text-ft-ink shadow-[2px_3px_0_#0d0624]"
                  >
                    {b.n}
                  </span>
                  <div>
                    <h3 className="font-ft-display text-[24px] font-normal leading-none">{b.title}</h3>
                    <p className="mt-1.5 text-[17px] font-bold leading-snug opacity-90">{b.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-6 flex items-center gap-3">
              <span className="text-[14px] font-extrabold opacity-80">Who&apos;s out there?</span>
              <ul className="m-0 flex list-none p-0">
                {PRIZES.map((p, i) => (
                  <li key={p.key} className={i ? "-ml-2" : ""}>
                    <AvatarRing src={`/avatars/${p.key}.webp`} alt={MYSTERY_NAME} size={44} bg={p.bg} lazy mystery />
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-7 font-ft-display text-[28px] font-normal leading-[1.05] text-ft-gold min-[900px]:text-[34px]">
              Will you find the thief and bring Grandma&apos;s deck home?
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3.5">
              <PillButton size="lg" href="/journey">
                Start the journey
              </PillButton>
            </div>
            <p className="mt-3 text-[14px] font-semibold opacity-75">Free, but you need a free account so your progress is saved.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
