/** One play-log line as a quiet centred chip; the accent colours a small dot, never the text. */
export function LogChip({ text, accent }: { text: string; accent?: string }) {
  return (
    <p className="mx-auto flex max-w-[92%] items-center gap-2 rounded-full bg-ft-felt/70 px-3 py-1 text-center font-ft-body text-[14px] leading-snug text-ft-text/80">
      {accent && <span aria-hidden className="size-2 flex-none rounded-full" style={{ background: accent }} />}
      <span className="min-w-0 break-words">{text}</span>
    </p>
  );
}
