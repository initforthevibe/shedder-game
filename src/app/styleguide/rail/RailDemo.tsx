"use client";

import { useMemo, useSyncExternalStore } from "react";
import GameTableView from "@/components/play/GameTableView";
import { RailStateView } from "@/components/rail/RailStateView";
import { RailBanner } from "@/components/rail/RailBanner";
import { RailGameOverView } from "@/components/rail/RailGameOverView";
import type { GameData } from "@/lib/game/useGame";
import { RAIL_LEGAL, railToGameView } from "@/lib/game/railClient";
import { RAIL_PLAYER_IDS, railState, railViewOf } from "@/lib/game/railFixtures";

export type RailDemoState = "live" | "reconnecting" | "next" | "finished" | "guest" | "guest-next";

const PLAYERS = [
  { profile_id: "p0", display_name: "Pascal", avatar: "gorilla" },
  { profile_id: "p1", display_name: "Mara", avatar: "frog" },
  { profile_id: "p2", display_name: "Kit", avatar: "punk" },
  { profile_id: "p3", display_name: "Joris Longname I", avatar: "shithead" },
];
const NO_EVENTS = { events: [], seq: 0 };

/**
 * True only on the client, after hydration. The table picks its layout (phone column or desktop with a
 * side panel) from `matchMedia` on its FIRST render and assumes that render is client-side: in the real
 * pages the view arrives after a fetch, so the server only ever renders the loading screen. This demo
 * has a view at once, so it must not be server-rendered, or a desktop window hydrates a phone page
 * (React error 418). The snapshot is `false` on the server and while hydrating, then `true`.
 */
function useAfterHydration(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/** The real table in rail mode with a fixture spectator view (a real engine game, no hands). */
export function RailDemo({ state }: { state: RailDemoState }) {
  const hydrated = useAfterHydration();
  const game = useMemo<GameData>(() => {
    const base = railViewOf(railState(6));
    const view = state === "finished" ? { ...base, phase: "finished" as const, finishedOrder: RAIL_PLAYER_IDS } : base;
    return {
      view: railToGameView(view),
      seat: null,
      legal: RAIL_LEGAL,
      send: async () => {},
      resolving: false,
      lastError: null,
      serverNow: () => 1_000,
    };
  }, [state]);
  if (!hydrated) return <RailStateView kind="loading" leagueHref="/styleguide" />;
  return (
    <GameTableView
      game={game}
      lastEvents={NO_EVENTS}
      players={PLAYERS}
      roomId=""
      gameId="styleguide"
      trackFinish={false}
      tableTitle="On the rail"
      railGuest={state === "guest" || state === "guest-next"}
      railStrip={
        <RailBanner
          leaveHref="/styleguide"
          watchers={3}
          reconnecting={state === "reconnecting"}
          nextGameHref={state === "next" || state === "guest-next" ? "/styleguide/rail" : null}
          guestJoin={state === "guest" || state === "guest-next" ? { href: "/styleguide", kind: "join" } : null}
        />
      }
      renderGameOver={({ finishedOrder, players }) => (
        <RailGameOverView finishedOrder={finishedOrder} players={players} leagueHref="/styleguide" />
      )}
    />
  );
}
