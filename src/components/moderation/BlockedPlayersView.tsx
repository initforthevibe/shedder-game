import { Avatar } from "@/components/play/Avatar";
import { PillButton } from "@/components/ui/PillButton";
import type { BlockedRow } from "@/lib/moderation/client";

export type BlockedState = { kind: "loading" } | { kind: "error" } | { kind: "ok"; rows: BlockedRow[] };

/** The account page's Blocked players list (DEV-592), markup only: one row per player with Unblock. */
export function BlockedPlayersView({
  state,
  busyId,
  notice,
  onUnblock,
  onRetry,
}: {
  state: BlockedState;
  busyId: string | null;
  notice: string | null;
  onUnblock: (id: string) => void;
  onRetry: () => void;
}) {
  return (
    <section aria-labelledby="blocked-title" className="mt-6 border-t-[3px] border-ft-ink/15 pt-6">
      <h2 id="blocked-title" className="font-ft-display text-[24px] font-normal leading-none">
        Blocked players
      </h2>
      <p className="mt-2 font-ft-body text-[15px] font-medium leading-snug text-ft-ink/70">
        You do not see their chat. Blocking does not remove anyone from a table you share. They are never told.
      </p>
      {state.kind === "loading" && (
        <p role="status" className="mt-3 font-ft-body text-[15px] font-bold text-ft-ink/70">
          Loading…
        </p>
      )}
      {state.kind === "error" && (
        <div role="alert" className="mt-3 flex items-center gap-3">
          <p className="font-ft-body text-[15px] font-bold">Could not load your blocked players.</p>
          <PillButton size="sm" variant="secondary" onClick={onRetry} className="min-h-11">
            Try again
          </PillButton>
        </div>
      )}
      {state.kind === "ok" && state.rows.length === 0 && (
        <p className="mt-3 font-ft-body text-[15px] font-bold text-ft-ink/70">You have not blocked anyone.</p>
      )}
      {state.kind === "ok" && state.rows.length > 0 && (
        <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
          {state.rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 rounded-[14px] border-[3px] border-ft-ink bg-white/60 py-2 pl-3 pr-2 text-ft-ink">
              <span
                aria-hidden
                className="grid size-10 flex-none place-items-center overflow-hidden rounded-full border-[3px] border-ft-ink bg-ft-gold text-[20px] leading-none shadow-[2px_2px_0_#1a1340]"
              >
                <Avatar value={r.avatar} size={40} className="grid h-full! w-full! place-items-center" />
              </span>
              <span className="min-w-0 flex-1 truncate font-ft-display text-[18px] leading-tight">{r.name}</span>
              <PillButton
                size="sm"
                variant="secondary"
                disabled={busyId === r.id}
                onClick={() => onUnblock(r.id)}
                aria-label={`Unblock ${r.name}`}
                className="min-h-11"
              >
                Unblock
              </PillButton>
            </li>
          ))}
        </ul>
      )}
      {notice && (
        <p role="alert" className="mt-3 font-ft-body text-[15px] font-bold">
          {notice}
        </p>
      )}
    </section>
  );
}
