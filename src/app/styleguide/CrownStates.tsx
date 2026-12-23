"use client";

import { SeatAvatar } from "@/components/table/parts";
import { ShitheadRibbon } from "@/components/table/ShitheadRibbon";
import { WinnerCrown } from "@/components/table/WinnerCrown";
import { TableSizesProvider } from "@/components/table/tableSizesContext";
import { tableSizes } from "@/components/table/tableSizes";

/** The winner's crown on a seat avatar, alone and over the Shithead ribbon, at phone and desktop sizes. */
export function CrownStates() {
  const row = (ribbon: boolean) => (
    <div className="flex items-end gap-10 pt-10">
      <ShitheadRibbon show={ribbon}>
        <span className="block">
          <SeatAvatar value="sailor" active={false} mine />
        </span>
        <WinnerCrown show />
      </ShitheadRibbon>
      <ShitheadRibbon show={ribbon}>
        <span className="block">
          <SeatAvatar value="granny" active={false} />
        </span>
        <WinnerCrown show />
      </ShitheadRibbon>
    </div>
  );
  return (
    <div className="flex flex-col gap-6" data-testid="crown-states">
      <div>
        <p className="mb-1 font-ft-body text-[14px] text-ft-text">Phone: your place and an opponent; then the winner who was last round&apos;s shithead</p>
        {row(false)}
        {row(true)}
      </div>
      <TableSizesProvider value={tableSizes("desktopLg")}>
        <p className="mb-1 font-ft-body text-[14px] text-ft-text">Large desktop</p>
        {row(false)}
      </TableSizesProvider>
    </div>
  );
}
