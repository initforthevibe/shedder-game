"use client";

import { useState } from "react";
import { HandToolsButton } from "@/components/table/HandToolsButton";
import type { SortMode } from "@/components/table/handSort";

/** The Hand key: off (no dot), on (dot), and its panel open and working. */
export function HandToolsStates() {
  const [sortMode, setSortMode] = useState<SortMode>("asc");
  const [grouped, setGrouped] = useState(true);
  return (
    <div className="flex flex-col gap-4" data-testid="hand-tools-states">
      <div className="flex items-center gap-6">
        <span className="flex items-center gap-2 font-ft-body text-[14px] text-ft-text">
          <HandToolsButton sortMode="deal" onSetSort={() => {}} grouped={false} onSetGrouped={() => {}} /> As dealt, not grouped
        </span>
        <span className="flex items-center gap-2 font-ft-body text-[14px] text-ft-text">
          <HandToolsButton sortMode="desc" onSetSort={() => {}} grouped={false} onSetGrouped={() => {}} /> Sorted (dot)
        </span>
      </div>
      {/* Room above for the upward panel. */}
      <div className="pt-[190px]">
        <HandToolsButton sortMode={sortMode} onSetSort={setSortMode} grouped={grouped} onSetGrouped={setGrouped} defaultOpen />
      </div>
    </div>
  );
}
