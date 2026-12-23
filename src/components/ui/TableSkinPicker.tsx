"use client";

import { TABLE_SKINS, type TableSkinId } from "@/lib/table/skins";

/**
 * The table skin picker (DEV-1009): the default felt and the six boss tables as small felt swatches.
 * A locked skin shows a lock and how to get it; on a boss level the whole picker is disabled with a
 * note (the boss plays on their own table). The pick is saved to the account by the caller.
 */
export function TableSkinPicker({
  skin,
  owned,
  forced = false,
  failed = false,
  onPick,
  tone = "table",
}: {
  skin: TableSkinId;
  owned: readonly TableSkinId[] | null;
  forced?: boolean;
  failed?: boolean;
  onPick: (id: TableSkinId) => void;
  /** "card": the account page, which draws its own heading. */
  tone?: "table" | "card";
}) {
  const has = (id: TableSkinId) => id === "felt" || (owned?.includes(id) ?? false);
  return (
    <fieldset className="flex flex-col gap-2" disabled={forced}>
      <legend className={tone === "table" ? "mb-1.5 font-ft-display text-[17px] text-ft-text" : "sr-only"}>Table</legend>
      {forced && <p className="text-[13px] font-bold text-ft-gold">This boss plays on their own table</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {TABLE_SKINS.map((s) => {
          const open = has(s.id);
          const on = s.id === skin;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              disabled={forced || !open}
              onClick={() => !on && onPick(s.id)}
              className={`relative flex min-h-[44px] items-center gap-2 rounded-xl border-[3px] px-2 py-1.5 text-left ${on ? "border-ft-gold bg-ft-ink" : "border-ft-ink bg-ft-felt/60"} disabled:cursor-not-allowed ${!open ? "opacity-70" : ""}`}
            >
              <span
                aria-hidden
                className="relative h-7 w-10 shrink-0 rounded-[8px] border-2 border-ft-ink"
                style={{ background: s.felt, boxShadow: `inset 0 0 0 2px ${s.rim}` }}
              >
                {!open && (
                  <svg viewBox="0 0 16 16" className="absolute inset-0 m-auto h-4 w-4">
                    <rect x="3" y="7" width="10" height="7" rx="1.5" fill="#f6eed6" stroke="#1a1340" strokeWidth="1.5" />
                    <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="#f6eed6" strokeWidth="2" />
                  </svg>
                )}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-extrabold text-ft-text">{s.name}</span>
                {!open && s.hint && <span className="block truncate text-[11px] font-bold text-ft-text/70">{s.hint}</span>}
              </span>
            </button>
          );
        })}
      </div>
      {failed && (
        <p role="alert" className="text-[13px] font-bold text-ft-pink">
          Couldn&apos;t save your table. Try again.
        </p>
      )}
    </fieldset>
  );
}
