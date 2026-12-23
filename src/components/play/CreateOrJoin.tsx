"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics/track";
import { NETWORK_ERROR_MESSAGE, SERVER_ERROR_MESSAGE, createRoomErrorMessage, joinByCodeErrorMessage } from "@/lib/game/playErrors";
import type { GameConfigState } from "./GameConfigControls";
import { DEFAULT_GAME_CONFIG, analyticsRuleset, configInput, loadCustom, pickRuleset, rulesetTouched, type CustomRuleset } from "@/lib/game/customRuleset";
import CreateOrJoinView from "./CreateOrJoinView";
import { usePreferredStart, useSavedRulesets } from "@/lib/game/useSavedRulesets";

export default function CreateOrJoin({ initialRuleset }: { initialRuleset?: { name: string; ruleset: CustomRuleset } }) {
  const router = useRouter();

  // --- Create form state ---
  const [config, setConfig] = useState<GameConfigState>(() =>
    initialRuleset ? loadCustom(pickRuleset(DEFAULT_GAME_CONFIG, "custom"), initialRuleset.ruleset, null) : DEFAULT_GAME_CONFIG,
  );
  const [series, setSeries] = useState(false);
  // DEV-1164: the setup opens on the preferred ruleset until the player touches the ruleset choice.
  const { onList, markTouched } = usePreferredStart(setConfig);
  // DEV-1282: a shared ruleset counts as the player's own choice, so the preferred one never replaces it.
  const shared = initialRuleset !== undefined;
  useEffect(() => {
    if (shared) markTouched();
  }, [shared, markTouched]);
  const savedRulesets = useSavedRulesets({ onList });
  const changeConfig = (next: GameConfigState) => {
    if (rulesetTouched(config, next)) markTouched();
    setConfig(next);
  };
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // --- Join form state ---
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const { turnSeconds } = config;
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...configInput(config), ...(series ? { series: true } : {}) }),
      });
      if (!res.ok) {
        setCreateError(createRoomErrorMessage(res.status));
        return;
      }
      const json = (await res.json().catch(() => null)) as { id?: string } | null;
      if (!json?.id) {
        setCreateError(SERVER_ERROR_MESSAGE);
        return;
      }
      // League rooms are created in LeagueDetail (league: true); this form makes open rooms.
      track("room_created", { ruleset: analyticsRuleset(config.ruleset), turn_seconds: turnSeconds, league: false });
      router.push(`/room/${json.id}`);
    } catch {
      setCreateError(NETWORK_ERROR_MESSAGE);
    } finally {
      setCreating(false);
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setJoining(true);
    setJoinError(null);
    try {
      const res = await fetch("/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.toUpperCase() }),
      });
      if (!res.ok) {
        // The body is read only to tell "room is full" from "room is not in lobby" on a 409; it is never shown.
        const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
        setJoinError(joinByCodeErrorMessage(res.status, body?.error));
        return;
      }
      const json = (await res.json().catch(() => null)) as { id?: string } | null;
      if (!json?.id) {
        setJoinError(SERVER_ERROR_MESSAGE);
        return;
      }
      track("room_joined", { via: "code" });
      router.push(`/room/${json.id}`);
    } catch {
      setJoinError(NETWORK_ERROR_MESSAGE);
    } finally {
      setJoining(false);
    }
  }

  return (
    <CreateOrJoinView
      config={config}
      series={series}
      onSeriesChange={setSeries}
      onConfigChange={changeConfig}
      creating={creating}
      createError={createError}
      onCreate={handleCreate}
      code={code}
      onCodeChange={setCode}
      joining={joining}
      joinError={joinError}
      onJoin={handleJoin}
      savedRulesets={savedRulesets}
    />
  );
}
