import type { Metadata } from "next";
import { FeltPage } from "@/components/ui/FeltPage";
import { PillButton } from "@/components/ui/PillButton";

export const metadata: Metadata = { title: "Ruleset not found | shithead.eu", robots: { index: false } };

/** One page for an unpublished, hidden or unknown ruleset (DEV-1282): it never says which. */
export default function RulesetNotFound() {
  return (
    <FeltPage>
      <main className="flex min-h-screen flex-col items-center justify-center px-4 py-16">
        <div className="w-full max-w-[28rem] rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624] sm:p-8">
          <h1 className="font-ft-display text-[36px] font-normal leading-none sm:text-[42px]">Ruleset not found</h1>
          <p className="mt-3 font-ft-body text-[18px] font-medium leading-snug">
            This ruleset isn&apos;t here any more. Its maker may have taken it down.
          </p>
          <div className="mt-6">
            <PillButton href="/rulesets" className="w-full">
              Browse rulesets
            </PillButton>
          </div>
        </div>
      </main>
    </FeltPage>
  );
}
