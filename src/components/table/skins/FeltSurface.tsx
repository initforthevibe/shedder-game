import type { CSSProperties, ReactNode } from "react";
import { skinById, type TableSkinId } from "@/lib/table/skins";
import { SkinStickers } from "./SkinStickers";

/**
 * The felt itself (DEV-1009): the ink-outlined table with its skin's colour, inner rail, pattern,
 * dashed line and rim stickers. The box is the same for every skin (only colours and decoration
 * change), so no tier or layout moves. Landscape keeps colour and pattern only.
 */
export function FeltSurface({ skin, landscape = false, children }: { skin: TableSkinId; landscape?: boolean; children?: ReactNode }) {
  const s = skinById(skin);
  return (
    <section
      aria-label="Table"
      data-skin={s.id}
      className={`relative h-full border-[3px] border-ft-ink bg-(--ft-felt-bg) ${landscape ? "rounded-[28px]" : "rounded-[44px]"}`}
      style={{ "--ft-felt-bg": s.felt, boxShadow: `0 6px 0 #0d0624, inset 0 0 0 4px ${s.rim}` } as CSSProperties}
    >
      <div aria-hidden className={`${s.pattern} pointer-events-none absolute! inset-0 overflow-hidden ${landscape ? "rounded-[25px]" : "rounded-[41px]"}`}>
        <div className={`absolute border-2 border-dashed ${landscape ? "inset-2 rounded-[20px]" : "inset-3.5 rounded-[32px]"}`} style={{ borderColor: s.dash }} />
        <SkinStickers skin={s.id} density={landscape ? "none" : "full"} />
      </div>
      {children}
    </section>
  );
}
