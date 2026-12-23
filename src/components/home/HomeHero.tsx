import { PillButton } from "@/components/ui/PillButton";
import { Stamp } from "@/components/ui/Stamp";
import { StickerBurst } from "@/components/ui/StickerBurst";
import { HeroPortrait } from "./HeroPortrait";
import { HeroSignIn } from "./HeroSignIn";

export function HomeHero() {
  return (
    <section className="relative mx-auto grid max-w-[1180px] items-center gap-5 overflow-x-clip px-4 pb-14 pt-[30px] min-[900px]:min-h-[520px] min-[900px]:grid-cols-[1.05fr_.95fr] min-[900px]:px-[34px]">
      <span aria-hidden className="pointer-events-none absolute left-[46%] top-5 -rotate-[14deg] text-[90px] opacity-10">♠</span>
      <span aria-hidden className="pointer-events-none absolute bottom-2.5 left-[3%] rotate-12 text-[90px] opacity-10">♦</span>
      <span aria-hidden className="pointer-events-none absolute right-[4%] top-2.5 rotate-[18deg] text-[90px] opacity-10">♥</span>

      <div className="relative">
        {/* The logo and the portrait's ribbon already say SHITHEAD, so the title says what the game asks. */}
        <h1
          className="max-w-[9ch] font-ft-display text-[60px] leading-[0.92] text-ft-gold min-[400px]:text-[68px] min-[900px]:text-[100px]"
          style={{ WebkitTextStroke: "12px #1a1340", paintOrder: "stroke fill", textShadow: "0 8px 0 #1a1340" }}
        >
          Whatever it takes.
        </h1>
        <p className="my-[26px] max-w-[30ch] text-[21px] font-bold leading-snug min-[900px]:text-[22px]">
          Play the Shithead card game with friends online for free. Get rid of your cards, or bear the consequences.
        </p>
        <div className="flex flex-wrap items-center gap-3.5">
          <PillButton size="lg" href="/play">
            Play with friends
          </PillButton>
          <PillButton variant="secondary" href="/practice">
            Practice vs bots
          </PillButton>
        </div>
        <p className="mt-4 text-[14px] font-semibold"><span className="opacity-75">Practice needs no sign-in.</span><HeroSignIn /></p>
      </div>

      <div className="relative h-[430px]">
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2">
          <HeroPortrait />
          <StickerBurst
            label="2 to 4 players"
            fill="#f9c22e"
            textClass="text-ft-ink"
            className="right-[-44px] top-[104px] rotate-[10deg] min-[420px]:right-[-70px]"
          >
            2–4
            <br />
            players
          </StickerBurst>
        </div>
        <Stamp className="absolute left-[-6px] top-9">Don&apos;t finish last!</Stamp>
      </div>
    </section>
  );
}
