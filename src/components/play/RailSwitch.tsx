"use client";

import { FeltSwitch } from "@/components/ui/FeltSwitch";
import { railSwitchHint, railSwitchLabel, type RailAudience } from "@/lib/rail/lobbyNotice";

/**
 * The host's watching switch (league rail), beside the SHIT series switch in the lobby's "Change the
 * table". Only for a league room; on by default. The words follow the league's level: members only,
 * or members and signed-in players for a Public league whose admin confirmed outsider watching; and
 * a line says so when a non-member is seated (that game cannot be watched whatever the switch says).
 * Lobby only: the rail is never switched mid-game (the server refuses it outside the lobby).
 */
export function RailSwitch({
  on,
  onChange,
  audience = "members",
  outsiderSeated = false,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  audience?: RailAudience;
  outsiderSeated?: boolean;
}) {
  return (
    <div className="space-y-2">
      <FeltSwitch tone="card" label={railSwitchLabel(audience)} on={on} onToggle={() => onChange(!on)} />
      <p className="m-0 font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">
        {railSwitchHint(on, audience, outsiderSeated)}
      </p>
    </div>
  );
}
