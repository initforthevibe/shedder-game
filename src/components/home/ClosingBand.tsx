import { PillButton } from "@/components/ui/PillButton";
import { Stamp } from "@/components/ui/Stamp";

export function ClosingBand() {
  return (
    <section className="mx-auto max-w-[1180px] px-4 pb-10 pt-[30px] min-[900px]:px-[34px]">
      <div className="ft-pat-sunburst relative overflow-hidden rounded-[32px] border-[3px] border-ft-ink bg-ft-hero px-6 py-[54px] text-center text-white shadow-[5px_6px_0_#0d0624] min-[900px]:px-10">
        <div aria-hidden className="pointer-events-none absolute inset-3 rounded-[24px] border-[2.5px] border-dashed border-[#ffffff33]" />
        <span aria-hidden className="pointer-events-none absolute right-[34px] top-[26px] z-[1] text-[54px] leading-none opacity-[0.16]">♠</span>
        <span aria-hidden className="pointer-events-none absolute bottom-[22px] left-[34px] z-[1] text-[54px] leading-none opacity-[0.16]">♥</span>
        <span aria-hidden className="pointer-events-none absolute bottom-[22px] right-[34px] z-[1] rotate-180 text-[54px] leading-none opacity-[0.16]">♣</span>

        <Stamp className="relative z-[2] mb-4 min-[900px]:absolute min-[900px]:left-10 min-[900px]:top-[30px] min-[900px]:mb-0">
          Your deal!
        </Stamp>
        <h2 className="relative z-[1] mb-6 font-ft-display text-[40px] leading-none min-[900px]:text-[62px]">
          Deal yourself in
        </h2>
        <PillButton size="lg" href="/play" className="relative z-[1]">
          Play with friends
        </PillButton>
      </div>
    </section>
  );
}
