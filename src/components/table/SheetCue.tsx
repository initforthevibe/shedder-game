"use client";

/**
 * The slim strip at the top of an open sheet. With a sheet open the stage behind it is
 * inert and covered, so this repeats the status line (gold on your turn) and, while a steal
 * or counter-eight window is open, the same pill the action bar shows (`pill`, rendered by
 * `WindowPills`), so it can be pressed without closing the sheet. It never takes focus.
 */
export function SheetCue({
  text,
  yourTurn,
  pill,
}: {
  text: string;
  yourTurn: boolean;
  pill?: React.ReactNode;
}) {
  return (
    <div
      className={[
        "mx-3 mt-2 flex min-h-11 flex-none items-center gap-2 rounded-[14px] border-2 border-ft-ink py-1 pl-3 pr-1.5",
        yourTurn ? "bg-ft-gold text-ft-ink shadow-[0_3px_0_#1a1340]" : "bg-ft-shadow/50 text-ft-text/85",
      ].join(" ")}
    >
      <p role="status" aria-live="polite" className="min-w-0 flex-1 truncate text-[14px] font-bold">
        {text}
      </p>
      {pill && <div className="flex flex-none items-center">{pill}</div>}
    </div>
  );
}
