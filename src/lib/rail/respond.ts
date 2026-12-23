import { NextResponse } from "next/server";
import { jsonError } from "@/lib/game/api";
import { railNotFound, type OpenRailResult } from "./data";

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * The HTTP answer for every result of `openRail` except `ok` (which each route builds itself).
 * `not_found` is THE uniform 404; the 409s carry fixed codes the client maps to fixed copy.
 */
export function respondToOpenResult(result: Exclude<OpenRailResult, { kind: "ok" }>): NextResponse {
  switch (result.kind) {
    case "not_found":
      return railNotFound();
    case "ended":
      return NextResponse.json({ ended: true }, { headers: NO_STORE });
    // `{ error, code }`: the code is the same fixed word, so the client tells "full" from "busy" without
    // reading prose. Reached only by a member who passed the access check.
    case "full":
      return NextResponse.json({ error: "rail_full", code: "rail_full" }, { status: 409, headers: NO_STORE });
    case "busy":
      return NextResponse.json({ error: "rail_busy", code: "rail_busy" }, { status: 409, headers: NO_STORE });
    case "limited":
      return jsonError(429, "slow down");
    case "error":
      return jsonError(500, "could not load");
  }
}
