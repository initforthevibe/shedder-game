import type { JourneyProgress } from "@/lib/journey/progress";
import { DEFAULT_SKIN, isTableSkinId, ownsSkin, type TableSkinId } from "./skins";

/** What the table-skin PUT does with a body, given the account's journey progress (pure). */
export type SkinPutDecision = { status: 200; skin: TableSkinId } | { status: 400 | 403 | 422 };

export function decideSkinPut(body: unknown, progress: JourneyProgress): SkinPutDecision {
  if (!body || typeof body !== "object" || Array.isArray(body) || !("skin" in body)) return { status: 400 };
  const skin = (body as { skin: unknown }).skin;
  if (typeof skin !== "string") return { status: 400 };
  if (!isTableSkinId(skin)) return { status: 422 };
  if (!ownsSkin(progress, skin)) return { status: 403 };
  return { status: 200, skin };
}

/** The skin a player actually sees: the stored pick while it is known and still owned, else the felt. */
export function effectiveStored(stored: string | null, progress: JourneyProgress): TableSkinId {
  return stored && isTableSkinId(stored) && ownsSkin(progress, stored) ? stored : DEFAULT_SKIN;
}
