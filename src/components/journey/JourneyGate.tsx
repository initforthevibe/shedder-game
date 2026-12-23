import Link from "next/link";
import { AuthCard } from "@/components/auth/AuthCard";
import { PillButton } from "@/components/ui/PillButton";
import { JOURNEY_GATE_COPY, journeyGateLinks } from "@/lib/journey/gate";

/** What a signed-out visitor sees at /journey: why it needs an account, and the two ways in. Practice stays free. */
export function JourneyGate() {
  const links = journeyGateLinks();
  return (
    <AuthCard title={JOURNEY_GATE_COPY.title} lede={JOURNEY_GATE_COPY.lede}>
      <ul className="mb-6 space-y-2 font-ft-body text-[18px] font-bold">
        {JOURNEY_GATE_COPY.points.map((line) => (
          <li key={line} className="flex gap-3">
            <span aria-hidden="true" className="mt-[6px] size-4 flex-none rounded-full border-[3px] border-ft-ink bg-ft-gold" />
            {line}
          </li>
        ))}
      </ul>
      <PillButton href={links.create} size="lg" className="w-full">
        Create account
      </PillButton>
      <PillButton href={links.signIn} variant="secondary" className="mt-4 w-full">
        Sign in
      </PillButton>
      <p className="mb-0 mt-5 text-center font-ft-body text-[16px] font-medium text-ft-ink/70">
        Just want a quick game?{" "}
        <Link href="/practice" className="font-bold underline decoration-2 underline-offset-2">
          Practice vs bots
        </Link>{" "}
        needs no account.
      </p>
    </AuthCard>
  );
}
