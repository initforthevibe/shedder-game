"use client";

import { useState } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { ERROR_CLASS } from "@/components/auth/fields";
import GameConfigControls from "./GameConfigControls";
import { SeriesSwitch } from "./SeriesSwitch";
import { RailSwitch } from "./RailSwitch";
import { railAudience, type RoomLeagueRail } from "@/lib/rail/lobbyNotice";
import { configInput, configStateOf, type GameConfigState } from "@/lib/game/customRuleset";
import { useSavedRulesets } from "@/lib/game/useSavedRulesets";
import { NETWORK_ERROR_MESSAGE, changeTableErrorMessage } from "@/lib/game/playErrors";

type Ruleset = Parameters<typeof configStateOf>[0];

/**
 * The host's "Change the table" in the lobby (DEV-566): the same controls as /play, opened on the
 * room's current rules. Save sends the table to `PATCH /api/rooms/[id]`; the server then
 * broadcasts `lobby` and every client (this one too) refreshes its room props.
 */
export function LobbyRulesEditor({ roomId, ruleset, series: seriesOn = false, league = null, onSaved }: { roomId: string; ruleset: Ruleset; /** The room plays a SHIT series now. */ series?: boolean; /** A league room (league rail): the host also gets the watching switch, worded for who can watch. */ league?: RoomLeagueRail | null; onSaved: () => void }) {
  const savedRulesets = useSavedRulesets();
  const [config, setConfig] = useState<GameConfigState | null>(null);
  const [series, setSeries] = useState(seriesOn);
  const [railOn, setRailOn] = useState(league?.railEnabled ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!config) {
    return (
      <PillButton variant="secondary" onClick={() => {
          setConfig(configStateOf(ruleset));
          setSeries(seriesOn);
          setRailOn(league?.railEnabled ?? true);
        }}>
        Change the table
      </PillButton>
    );
  }

  async function save(next: GameConfigState) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/rooms/${roomId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...configInput(next), series, ...(league ? { railEnabled: railOn } : {}) }),
      });
      if (!res.ok) {
        setError(changeTableErrorMessage(res.status));
        return;
      }
      setConfig(null);
      onSaved();
    } catch {
      setError(NETWORK_ERROR_MESSAGE);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <GameConfigControls allowTricks={!league} value={config} onChange={setConfig} savedRulesets={savedRulesets} />
      <SeriesSwitch on={series} onChange={setSeries} />
      {league && <RailSwitch on={railOn} onChange={setRailOn} audience={railAudience(league)} outsiderSeated={league.outsiderSeated} />}
      {error && (
        <div role="alert" className={ERROR_CLASS}>
          {error}
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <PillButton disabled={saving} onClick={() => save(config)}>
          {saving ? "Saving..." : "Save table"}
        </PillButton>
        <PillButton
          variant="secondary"
          disabled={saving}
          onClick={() => {
            setConfig(null);
            setError(null);
          }}
        >
          Cancel
        </PillButton>
      </div>
    </div>
  );
}
