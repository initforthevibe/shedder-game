"use client";

import { startTransition, useEffect, useRef } from "react";
import { FeltPage } from "@/components/ui/FeltPage";
import { PillButton } from "@/components/ui/PillButton";
import { captureError } from "@/lib/analytics/track";

/**
 * Shared body of the App Router error boundaries (error.tsx and global-error.tsx): reports the
 * error once (the ref keeps Strict Mode's second effect run from reporting twice) and offers a
 * retry. It shows no error text, only a fixed message.
 */
export function ErrorScreen({
  error,
  reset,
  refresh,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  /** Re-fetches server data before retrying; the route boundary passes router.refresh. */
  refresh?: () => void;
}) {
  const reported = useRef<unknown>(null);
  useEffect(() => {
    if (reported.current === error) return;
    reported.current = error;
    captureError(error);
  }, [error]);

  return (
    <FeltPage>
      <main className="flex min-h-screen flex-col items-center justify-center px-4 py-16">
        <div className="w-full max-w-[28rem] rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624] sm:p-8">
          <h1 className="font-ft-display text-[36px] font-normal leading-none sm:text-[42px]">
            Well, that broke
          </h1>
          <p className="mt-3 font-ft-body text-[18px] font-medium leading-snug">
            Something went wrong on our side. Give it another go.
          </p>
          <div className="mt-6">
            <PillButton
              onClick={() => {
                if (!refresh) return reset();
                startTransition(() => {
                  refresh();
                  reset();
                });
              }}
              className="w-full"
            >
              Try again
            </PillButton>
          </div>
        </div>
      </main>
    </FeltPage>
  );
}
