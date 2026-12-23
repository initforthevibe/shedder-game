import type { Metadata } from "next";
import { FeltPage } from "@/components/ui/FeltPage";
import { PillButton } from "@/components/ui/PillButton";

export const metadata: Metadata = { title: "Page not found" };

/** The 404 page, in the felt look (the default one falls back to the system font). */
export default function NotFound() {
  return (
    <FeltPage>
      <main className="flex min-h-screen flex-col items-center justify-center px-4 py-16">
        <div className="w-full max-w-[28rem] rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624] sm:p-8">
          <h1 className="font-ft-display text-[36px] font-normal leading-none sm:text-[42px]">
            Nothing on this table
          </h1>
          <p className="mt-3 font-ft-body text-[18px] font-medium leading-snug">
            That page does not exist, or it moved. Head back to the start.
          </p>
          <div className="mt-6">
            <PillButton href="/" className="w-full">
              Back home
            </PillButton>
          </div>
        </div>
      </main>
    </FeltPage>
  );
}
