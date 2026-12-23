import { FeltPage } from "@/components/ui/FeltPage";
import { SiteNav } from "@/components/home/SiteNav";

/** Shown while a profile loads (DEV-580). */
export default function Loading() {
  return (
    <FeltPage>
      <SiteNav />
      <main className="mx-auto w-full max-w-[34rem] px-4 pb-16 pt-2">
        <div className="rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624] sm:p-8">
          <p role="status" className="font-ft-display text-[24px] leading-tight">
            Loading profile…
          </p>
        </div>
      </main>
    </FeltPage>
  );
}
