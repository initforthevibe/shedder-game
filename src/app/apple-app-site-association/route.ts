import { aasaResponse } from "@/lib/native/aasa";

// The same file at the root path (older iOS versions look here as well).
export const dynamic = "force-dynamic";

export function GET() {
  return aasaResponse({ teamId: process.env.APPLE_TEAM_ID, bundleId: process.env.APPLE_BUNDLE_ID });
}
