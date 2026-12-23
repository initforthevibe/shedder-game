import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUserId } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { parseJourneySave } from "@/lib/journey/recovery";

const headers = { "Cache-Control": "private, no-store" };
const uuid = (id: unknown) => typeof id === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(id);

async function authorize(request: Request) {
  const user = await requireUserId();
  if (!user) return jsonError(401, "unauthorized");
  // A tab may still be open after the browser switched accounts.
  if (request.headers.get("x-journey-account") !== user.id) return jsonError(403, "account changed");
  if (!(await rateLimit(`journey-deal:${user.id}`, 180, 60))) return jsonError(429, "slow down");
  return user.id;
}

export async function GET(request: Request) {
  const id = await authorize(request);
  if (typeof id !== "string") return id;
  const { data, error } = await createServiceClient().from("journey_deals")
    .select("revision,snapshot").eq("profile_id", id).maybeSingle();
  if (error) return jsonError(500, "could not load");
  return NextResponse.json(data ?? { revision: null, snapshot: null }, { headers });
}

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const id = await authorize(request);
  if (typeof id !== "string") return id;
  if (Number(request.headers.get("content-length")) > 524288) return jsonError(413, "too large");
  const { base, revision, snapshot } = (await request.json().catch(() => null)) ?? {};
  if (!(base === null || uuid(base)) || !uuid(revision) || base === revision ||
      !(snapshot === null || (typeof snapshot === "string" && Buffer.byteLength(snapshot) <= 262144 && parseJourneySave(snapshot)))) {
    return jsonError(400, "invalid checkpoint");
  }

  // Insert only on the first write. All later writes, including clears,
  // must still match the exact revision the player started from.
  const table = createServiceClient().from("journey_deals");
  const write = base === null
    ? table.insert({ profile_id: id, revision, snapshot })
    : table.update({ revision, snapshot }).eq("profile_id", id).eq("revision", base);
  const { data, error } = await write.select("revision").maybeSingle();
  if (error && error.code !== "23505") return jsonError(500, "could not save");
  if (!data) return jsonError(409, "checkpoint changed");
  return NextResponse.json(data, { headers });
}
