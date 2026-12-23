import { AvatarRing } from "@/components/ui/AvatarRing";
import { PillButton } from "@/components/ui/PillButton";
import { SectionHead } from "./BentoSection";

/**
 * Game modes: the three ways in (Practice first, owner 2026-12-04, DEV-1257), straight after the hero, so a first visit sees what it can do
 * before how the game works (DEV-1238). One card per mode, one key each; Leagues are not a mode
 * (they keep score over games with friends) and keep their own section further down.
 * Story Mode shows only Grandma: the bosses stay a surprise.
 */
const MODES = [
  {
    id: "practice",
    tag: "No sign-in",
    title: "Practice",
    line: "One to three bots, no waiting. Learn the ropes or settle a grudge.",
    cta: "Deal me in",
    href: "/practice",
    tone: "bg-ft-panel",
    faces: [
      { key: "sailor", bg: "#3f9a98" },
      { key: "chicken", bg: "#f9c22e" },
      { key: "dove", bg: "#466ee0" },
    ],
  },
  {
    id: "story",
    tag: "Solo · free account",
    title: "Story Mode",
    line: "Grandma's deck has been stolen. Win it back, one table at a time.",
    cta: "Start the journey",
    href: "/journey",
    tone: "bg-ft-hero",
    faces: [{ key: "grandma", bg: "#ff8fc0" }],
  },
  {
    id: "friends",
    tag: "2–4 players",
    title: "Play with friends",
    line: "Open a private table, drop the link in the group chat, deal.",
    cta: "Create a table",
    href: "/play",
    tone: "bg-ft-teal",
    faces: [
      { key: "gorilla", bg: "#f9c22e" },
      { key: "marnie", bg: "#ff8fc0" },
      { key: "punk", bg: "#466ee0" },
    ],
  },
] as const;

export function GameModesSection() {
  return (
    <section id="game-modes" className="mx-auto max-w-[1180px] scroll-mt-4 px-4 pb-[30px] pt-10 min-[900px]:px-[34px]">
      <SectionHead title="Game modes" sub="Warm up against the bots, go it alone, or gather your friends." />
      <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 min-[900px]:grid-cols-3">
        {MODES.map((mode) => (
          <li
            key={mode.id}
            className={`relative flex flex-col items-center overflow-hidden rounded-[28px] border-[3px] border-ft-ink px-6 pb-7 pt-6 text-center shadow-[5px_6px_0_#0d0624] ${mode.tone}`}
          >
            <span className="rounded-full border-[2.5px] border-ft-ink bg-ft-cream px-3 py-0.5 text-[13px] font-extrabold text-ft-ink">
              {mode.tag}
            </span>
            <div aria-hidden="true" className="mt-5 flex h-[84px] items-center justify-center">
              {mode.faces.map((f, i) => (
                <AvatarRing
                  key={f.key}
                  src={`/avatars/${f.key}.webp`}
                  alt=""
                  size={mode.faces.length === 1 ? 84 : 64}
                  bg={f.bg}
                  lazy
                  className={mode.faces.length === 1 ? "" : `-mx-1.5 ${i % 2 ? "rotate-6" : "-rotate-6"}`}
                />
              ))}
            </div>
            <h3 className="mt-4 font-ft-display text-[32px] font-normal leading-none">{mode.title}</h3>
            <p className="mb-6 mt-2.5 max-w-[30ch] flex-1 text-[17px] font-bold leading-snug">{mode.line}</p>
            <PillButton href={mode.href}>{mode.cta}</PillButton>
          </li>
        ))}
      </ul>
    </section>
  );
}
