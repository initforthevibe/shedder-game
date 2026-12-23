"use client";

import { TableSkinPicker } from "@/components/ui/TableSkinPicker";
import { useTableSkin } from "@/lib/table/skinStore";

/**
 * The "Table" section of the account page (DEV-1009): the table skin, saved to the account, so it
 * follows the player to every device. Same store as the table menu's picker. Boss tables unlock by
 * beating their boss in Story Mode.
 */
export function TableSkinSettings() {
  const own = useTableSkin();
  if (!own.signedIn) return null;
  return (
    <section aria-labelledby="table-skin-title" className="mb-6 mt-6 border-t-[3px] border-ft-ink/15 pt-6">
      <h2 id="table-skin-title" className="font-ft-display text-[24px] font-normal leading-none">
        Table
      </h2>
      <p className="mb-3 mt-2 font-ft-body text-[15px] font-medium text-ft-ink/70">
        The table you play on, in every game. Only you see it. Beat a boss in Story Mode to unlock their table.
      </p>
      <TableSkinPicker tone="card" skin={own.skin} owned={own.owned} failed={own.failed} onPick={(id) => void own.pick(id)} />
    </section>
  );
}
