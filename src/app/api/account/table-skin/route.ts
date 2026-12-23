import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { loadJourneyProgress } from "@/lib/journey/progressData";
import { loadStoredSkin, saveTableSkin } from "@/lib/table/skinData";
import { decideSkinPut, effectiveStored } from "@/lib/table/skinRequest";
import { TABLE_SKIN_IDS, unlockedTableSkins } from "@/lib/table/skins";

/**
 * The signed-in player's OWN table skin (DEV-1009). No id parameter: nobody reads another player's pick.
 *
 * GET -> { skin, owned } the effective skin (the stored pick while it is still owned, else "felt") and the
 *        skins the account has unlocked, in list order (the server knows the progress of every device).
 * PUT { skin } -> { skin } after checking the unlock against the account's journey progress.
 *     400 bad body, 422 unknown skin, 403 a skin not unlocked; nothing is written then.
 */
const HEADERS = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`table-skin-get:${user.id}`, 60, 600))) return jsonError(429, "slow down");

  const db = createServiceClient();
  const [stored, progress] = await Promise.all([loadStoredSkin(db, user.id), loadJourneyProgress(db, user.id)]);
  if (stored === undefined || !progress) return jsonError(500, "could not load");
  const owned = unlockedTableSkins(progress);
  return NextResponse.json({ skin: effectiveStored(stored, progress), owned: TABLE_SKIN_IDS.filter((id) => owned.has(id)) }, { headers: HEADERS });
}

export async function PUT(request: Request) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`table-skin-put:${user.id}`, 60, 600))) return jsonError(429, "slow down");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const db = createServiceClient();
  const progress = await loadJourneyProgress(db, user.id);
  if (!progress) return jsonError(500, "could not load");
  const decision = decideSkinPut(body, progress);
  if (decision.status !== 200) return jsonError(decision.status, decision.status === 400 ? "bad request" : decision.status === 422 ? "unknown skin" : "locked");
  if (!(await saveTableSkin(db, user.id, decision.skin))) return jsonError(500, "could not save");
  return NextResponse.json({ skin: decision.skin }, { headers: HEADERS });
}
