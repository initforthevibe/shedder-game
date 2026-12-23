import { useId } from "react";
import { SeriesSwitch } from "./SeriesSwitch";
import GameConfigControls, { type GameConfigState } from "./GameConfigControls";
import type { SavedRulesetsControl } from "@/lib/game/useSavedRulesets";
import { PillButton } from "@/components/ui/PillButton";
import { CARD_CLASS, ERROR_CLASS, INPUT_CLASS, LABEL_CLASS } from "@/components/auth/fields";

export interface CreateOrJoinViewProps {
  config: GameConfigState;
  /** SHIT series switch (DEV-541); both left out and the switch is not shown. */
  series?: boolean;
  onSeriesChange?: (on: boolean) => void;
  onConfigChange: (next: GameConfigState) => void;
  creating: boolean;
  createError: string | null;
  onCreate: (e: React.FormEvent) => void;
  code: string;
  onCodeChange: (next: string) => void;
  joining: boolean;
  joinError: string | null;
  onJoin: (e: React.FormEvent) => void;
  /** The style guide shows the house-rule list open. */
  defaultHouseRulesOpen?: boolean;
  /** The player's saved rulesets (the style guide leaves them out). */
  savedRulesets?: SavedRulesetsControl;
}

/** The two felt cards on /play: start a table, or join one by code. Markup only; CreateOrJoin owns state and requests. */
export default function CreateOrJoinView({
  config,
  series = false,
  onSeriesChange,
  onConfigChange,
  creating,
  createError,
  onCreate,
  code,
  onCodeChange,
  joining,
  joinError,
  onJoin,
  defaultHouseRulesOpen,
  savedRulesets,
}: CreateOrJoinViewProps) {
  const uid = useId();
  return (
    <div className="@container">
      <div className="grid gap-6 @[46rem]:grid-cols-[3fr_2fr] @[46rem]:items-start">
        {/* Start a table */}
        <section className={CARD_CLASS} aria-labelledby={`${uid}-start-table-title`}>
          <h2 id={`${uid}-start-table-title`} className="mb-6 font-ft-display text-[32px] font-normal leading-none">
            Start a table
          </h2>
          <form onSubmit={onCreate}>
            <GameConfigControls
              value={config}
              onChange={onConfigChange}
              defaultHouseRulesOpen={defaultHouseRulesOpen}
              savedRulesets={savedRulesets}
            />
            {onSeriesChange && (
              <div className="mt-6">
                <SeriesSwitch on={series} onChange={onSeriesChange} />
              </div>
            )}
            {createError && (
              <div role="alert" className={`${ERROR_CLASS} mt-6`}>
                {createError}
              </div>
            )}
            <PillButton type="submit" size="lg" className="mt-6 w-full" disabled={creating}>
              {creating ? "Setting the table..." : "Deal me in"}
            </PillButton>
          </form>
        </section>

        {/* Join a table */}
        <section className={CARD_CLASS} aria-labelledby={`${uid}-join-table-title`}>
          <h2 id={`${uid}-join-table-title`} className="mb-2 font-ft-display text-[32px] font-normal leading-none">
            Join a table
          </h2>
          <p className="mb-6 font-ft-body text-[18px] font-medium leading-snug">
            Got a room code? Six characters, you know what to do.
          </p>
          <form onSubmit={onJoin}>
            <label htmlFor={`${uid}-room-code`} className={LABEL_CLASS}>
              Room code
            </label>
            <input
              id={`${uid}-room-code`}
              type="text"
              value={code}
              onChange={(e) => onCodeChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
              maxLength={6}
              placeholder="ABCDEF"
              required
              autoComplete="off"
              spellCheck={false}
              aria-describedby={`${uid}-room-code-count`}
              className={`${INPUT_CLASS} min-h-[56px] text-center font-ft-display text-[30px] uppercase tracking-[0.25em]`}
            />
            <p id={`${uid}-room-code-count`} className="mt-1.5 text-center font-ft-body text-[15px] font-medium text-ft-ink/70">
              {code.length}/6 characters
            </p>
            {joinError && (
              <div role="alert" className={`${ERROR_CLASS} mt-5`}>
                {joinError}
              </div>
            )}
            <PillButton
              type="submit"
              size="lg"
              variant="secondary"
              className="mt-5 w-full"
              disabled={joining || code.length !== 6}
            >
              {joining ? "Joining..." : "Take a seat"}
            </PillButton>
          </form>
        </section>
      </div>
    </div>
  );
}
