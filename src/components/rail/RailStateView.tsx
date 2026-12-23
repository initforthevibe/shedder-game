import { FeltPage } from "@/components/ui/FeltPage";
import { PillButton } from "@/components/ui/PillButton";
import { RAIL_COPY, RAIL_ENDED_COPY, type RailFailureKind } from "@/lib/game/railErrors";

export type RailStateKind = "loading" | "ended" | RailFailureKind;

/**
 * The rail's full-screen states in the felt look of the 404 page (DEV-600): the loading skeleton, a
 * table that is not on air or not yours to watch, a full rail, a rate limit, a lost session, a server
 * error and a game that ended before the viewer arrived. The words are fixed (`railErrors.ts`); a
 * missing game, a non-member and rail-off all read the same. `inline` drops the full-height frame
 * (the style guide draws several at once).
 */
export function RailStateView({
  kind,
  leagueHref,
  signInHref,
  onRetry,
  inline = false,
}: {
  kind: RailStateKind;
  /** Where "Back to league" goes. */
  leagueHref: string;
  /** Where "Sign in" goes (the signed-out state). */
  signInHref?: string;
  /** "Try again" (full rail, rate limit, error). */
  onRetry?: () => void;
  inline?: boolean;
}) {
  const frame = inline ? "flex flex-col items-center justify-center px-4 py-10" : "flex min-h-screen flex-col items-center justify-center px-4 py-16";
  if (kind === "loading") {
    return (
      <FeltPage className={inline ? "bg-ft-felt" : ""}>
        <main aria-busy="true" aria-label="Finding the table" className={`${frame} text-center`}>
          <div aria-hidden className="mb-4 animate-pulse text-7xl text-ft-gold">{"♠"}</div>
          <h1 className="font-ft-display text-3xl text-ft-gold">Finding the table&hellip;</h1>
          <div aria-hidden className="mt-8 flex w-full max-w-[22rem] flex-col gap-3">
            <div className="h-24 animate-pulse rounded-[44px] border-[3px] border-ft-ink bg-ft-panel/70" />
            <div className="h-9 animate-pulse rounded-full border-[3px] border-ft-ink bg-ft-panel/70" />
          </div>
        </main>
      </FeltPage>
    );
  }
  const copy = kind === "ended" ? RAIL_ENDED_COPY : RAIL_COPY[kind];
  const retry = kind === "full" || kind === "busy" || kind === "rateLimited" || kind === "error";
  return (
    <FeltPage className={inline ? "bg-ft-felt" : ""}>
      <main className={frame}>
        <div className="w-full max-w-[28rem] rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624] sm:p-8">
          <h1 className="font-ft-display text-[34px] font-normal leading-none sm:text-[40px]">{copy.title}</h1>
          <p className="mt-3 font-ft-body text-[18px] font-medium leading-snug">{copy.lede}</p>
          <div className="mt-6 flex flex-col gap-3">
            {kind === "signedOut" && signInHref && (
              <PillButton href={signInHref} className="w-full">
                Sign in
              </PillButton>
            )}
            {retry && onRetry && (
              <PillButton onClick={onRetry} className="w-full">
                Try again
              </PillButton>
            )}
            <PillButton href={leagueHref} variant={kind === "ended" ? "primary" : "secondary"} className="w-full">
              Back to league
            </PillButton>
          </div>
        </div>
      </main>
    </FeltPage>
  );
}
