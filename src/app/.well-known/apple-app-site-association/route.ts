import { aasaResponse } from "@/lib/native/aasa";

// Read the env on every request: the ids are set in Vercel once the Apple account exists.
export const dynamic = "force-dynamic";

export function GET() {
  return aasaResponse({ teamId: process.env.APPLE_TEAM_ID, bundleId: process.env.APPLE_BUNDLE_ID });
}
