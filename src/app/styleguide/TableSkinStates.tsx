"use client";

import { FeltSurface } from "@/components/table/skins/FeltSurface";
import { TableSkinPicker } from "@/components/ui/TableSkinPicker";
import { PlayingCard } from "@/components/ui/PlayingCard";
import { TABLE_SKINS, type TableSkinId } from "@/lib/table/skins";

/** DEV-1009: every table skin at the phone felt size (351x538), the 320px phone and landscape, plus the picker. */
function Sample({ skin, w, h, landscape = false }: { skin: TableSkinId; w: number; h: number; landscape?: boolean }) {
  return (
    <div style={{ width: w, height: h }}>
      <FeltSurface skin={skin} landscape={landscape}>
        <div className="relative flex h-full items-center justify-center gap-3">
          <PlayingCard card="" faceDown size="md" decorative />
          <PlayingCard card="9♥" size="md" decorative />
        </div>
      </FeltSurface>
    </div>
  );
}

export function TableSkinStates() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap gap-6">
        {TABLE_SKINS.map((s) => (
          <figure key={s.id} className="flex flex-col gap-2">
            <Sample skin={s.id} w={351} h={538} />
            <figcaption className="text-[13px] font-bold text-ft-text/80">{s.name} · phone</figcaption>
          </figure>
        ))}
      </div>
      <div className="flex flex-wrap gap-6">
        {TABLE_SKINS.filter((s) => s.id !== "felt").map((s) => (
          <figure key={s.id} className="flex flex-col gap-2">
            <Sample skin={s.id} w={296} h={294} />
            <figcaption className="text-[13px] font-bold text-ft-text/80">{s.name} · 320px phone (corners only)</figcaption>
          </figure>
        ))}
      </div>
      <div className="flex flex-wrap gap-6">
        {TABLE_SKINS.filter((s) => s.id !== "felt").map((s) => (
          <figure key={s.id} className="flex flex-col gap-2">
            <Sample skin={s.id} w={560} h={220} landscape />
            <figcaption className="text-[13px] font-bold text-ft-text/80">{s.name} · landscape (no stickers)</figcaption>
          </figure>
        ))}
      </div>
      <div className="grid max-w-[720px] gap-6 sm:grid-cols-2">
        <div className="rounded-2xl bg-ft-panel p-4">
          <TableSkinPicker skin="casino" owned={["felt", "disco", "casino"]} onPick={() => {}} />
        </div>
        <div className="rounded-2xl bg-ft-panel p-4">
          <TableSkinPicker skin="throne" owned={["felt", "throne"]} forced onPick={() => {}} />
        </div>
        <div className="rounded-2xl bg-ft-panel p-4">
          <TableSkinPicker skin="felt" owned={["felt"]} failed onPick={() => {}} />
        </div>
      </div>
    </div>
  );
}
