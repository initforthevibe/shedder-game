import type { Viewport } from "next";
import { RailDemo, type RailDemoState } from "./RailDemo";

export const metadata = { robots: { index: false } };
export const viewport: Viewport = { themeColor: "#24104a" };

const STATES: RailDemoState[] = ["live", "reconnecting", "next", "finished", "guest", "guest-next"];

/**
 * The whole rail table with sample data (DEV-600), for checking the phone, landscape and desktop
 * layouts: /styleguide/rail?state=live | reconnecting | next | finished | guest | guest-next (a guest
 * is a signed-in non-member on a public league's rail, with the Join key). A real engine game, seen
 * as a spectator: no hand, no action bar, no tips, no chat channel.
 */
export default async function RailStyleguidePage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const { state } = await searchParams;
  const shown = STATES.find((s) => s === state) ?? "live";
  return <RailDemo state={shown} />;
}
