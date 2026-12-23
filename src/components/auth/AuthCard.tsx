import Link from "next/link";
import { FeltPage } from "@/components/ui/FeltPage";
import { FtWordmark } from "@/components/ui/FtWordmark";

/** Shared felt-table frame for the sign-in, sign-up and confirm screens. */
export function AuthCard({
  step,
  title,
  lede,
  wide,
  children,
}: {
  step?: number;
  title: string;
  lede?: string;
  /** A wider card for forms with side-by-side choices (practice setup). */
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <FeltPage>
      <main className="flex min-h-screen flex-col items-center px-4 pb-16 pt-8">
        <Link href="/" aria-label="Shithead home" className="mb-8 no-underline">
          <FtWordmark />
        </Link>
        <div className={`w-full ${wide ? "max-w-[36rem]" : "max-w-[28rem]"} rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624] sm:p-8`}>
          {step !== undefined && (
            <p className="mb-2 font-ft-body text-[14px] font-bold uppercase tracking-[0.08em] text-ft-ink/60">
              Step {step} of 5
            </p>
          )}
          <h1 className="font-ft-display text-[36px] font-normal leading-none sm:text-[42px]">
            {title}
          </h1>
          {lede && <p className="mt-3 font-ft-body text-[18px] font-medium leading-snug">{lede}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </FeltPage>
  );
}
