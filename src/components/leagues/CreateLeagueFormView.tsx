import { PillButton } from "@/components/ui/PillButton";
import { INPUT_CLASS, LABEL_CLASS } from "@/components/auth/fields";
import { TABLE_LEVEL_HINT, TABLE_LEVELS, tableLevel, type TableLevel } from "@/lib/game/tableLevel";
import { CARD_CLASS, ErrorBox } from "./parts";
import { ConfirmSheet } from "./ConfirmSheet";
import { LevelChoice } from "./LevelChoice";
import { GO_PUBLIC_COPY, type LeagueVisibility } from "@/lib/leagues/privacy";
import { TurnTimerPicker } from "@/components/play/TurnTimerPicker";
import { CustomRulesetEditor } from "@/components/play/CustomRulesetEditor";
import { SaveRulesetForm, SavedRulesetList } from "@/components/play/SavedRulesetPanel";
import { MarketplaceSection } from "@/components/play/MarketplaceSection";
import { editCopy, loadCustom, packageOf, pickRuleset, pickSaved, setStealing, type CustomRuleset, type SavedRuleset, type SetupChoice } from "@/lib/game/customRuleset";
import { STEALING_RULE } from "@/../content/rules";
import type { SavedRulesetsControl } from "@/lib/game/useSavedRulesets";


export interface CreateLeagueValues {
  name: string;
  visibility: LeagueVisibility;
  ruleset: SetupChoice;
  /** The Custom editor's table; null until Custom is first picked. */
  custom: CustomRuleset | null;
  /** House rule: Stealing (four of a kind steals the turn; with Skip on a card, a counter-skip). */
  stealing: boolean;
  /** The saved ruleset the editor holds unchanged (the league then plays it under its name), or null. */
  saved: { id: string; name: string; packaged?: boolean } | null;
  beforeSaved?: { custom: CustomRuleset | null; stealing: boolean; prison?: Record<string, boolean> } | null;
  lastSavedId?: string | null;
  turnSeconds: number;
  prison: Record<string, boolean>;
}

export interface PrisonRuleOption {
  key: string;
  title: string;
  body: string;
}

export interface CreateLeagueFormViewProps {
  values: CreateLeagueValues;
  prisonRules: PrisonRuleOption[];
  onChange: (patch: Partial<CreateLeagueValues>) => void;
  onTogglePrison: (key: string) => void;
  onLevelChange: (level: TableLevel) => void;
  submitting: boolean;
  error: string | null;
  onSubmit: (e: React.FormEvent) => void;
  /** The admin's saved rulesets (the style guide leaves them out). */
  savedRulesets?: SavedRulesetsControl;
  /** Public was chosen and the admin has not yet confirmed what that exposes: the sheet shows. */
  confirmingPublic?: boolean;
  onConfirmPublic?: () => void;
  onCancelPublic?: () => void;
  /** Draw the sheet in the page flow (the style guide). */
  sheetInline?: boolean;
}

const LEVEL_TITLE: Record<TableLevel, string> = { beginner: "Beginner", expert: "Expert" };

const LEGEND_CLASS = "mb-2 p-0 font-ft-body text-[16px] font-bold";

/** Look of one choice card; the real radio or checkbox is the `peer` before it. */
const CHOICE_FACE =
  "block min-h-[44px] rounded-[16px] border-[3px] border-ft-ink bg-ft-face px-4 py-3 text-ft-ink transition-colors hover:bg-ft-cream peer-checked:bg-ft-gold peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ft-blue";

function ChoiceCard({
  name,
  value,
  checked,
  onSelect,
  title,
  hint,
}: {
  name: string;
  value: string;
  checked: boolean;
  onSelect: () => void;
  title: string;
  hint: string;
}) {
  return (
    <label className="block cursor-pointer">
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onSelect}
        className="peer sr-only"
      />
      <span className={CHOICE_FACE}>
        <span className="block font-ft-display text-[20px] leading-tight">{title}</span>
        <span className="mt-1 block font-ft-body text-[15px] font-medium leading-snug">{hint}</span>
      </span>
    </label>
  );
}

/** Presentational create-a-league form. State and the submit call live in CreateLeagueForm. */
export function CreateLeagueFormView({
  values,
  prisonRules,
  onChange,
  onTogglePrison,
  onLevelChange,
  submitting,
  error,
  onSubmit,
  savedRulesets,
  confirmingPublic = false,
  onConfirmPublic,
  onCancelPublic,
  sheetInline = false,
}: CreateLeagueFormViewProps) {
  const savedList = savedRulesets?.list ?? [];
  const save = savedRulesets?.save;
  /** The fields the shared ruleset, Stealing and load helpers change, passed on as a patch. */
  const patchOf = ({ ruleset, custom, saved, stealing, beforeSaved, lastSavedId, prison }: CreateLeagueValues) =>
    onChange({ ruleset, custom, saved, stealing, beforeSaved, lastSavedId, prison });
  const pickChoice = (next: SetupChoice) => patchOf(pickRuleset(values, next, savedList));
  const loadSaved = (saved: SavedRuleset) => patchOf(pickSaved(values, saved));

  return (
    <div className={`${CARD_CLASS} sm:p-8`}>
      <h2 className="font-ft-display text-[32px] font-normal leading-none sm:text-[38px]">
        Create a league
      </h2>

      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-6">
        <div>
          <label htmlFor="league-name" className={LABEL_CLASS}>
            League name <span className="font-medium text-ft-ink/60">(1-40 characters)</span>
          </label>
          <input
            id="league-name"
            type="text"
            value={values.name}
            onChange={(e) => onChange({ name: e.target.value })}
            maxLength={40}
            minLength={1}
            placeholder="Friday night carnage"
            required
            autoComplete="off"
            className={INPUT_CLASS}
          />
          <p className="mt-1 text-right font-ft-body text-[14px] font-medium text-ft-ink/60">
            {values.name.trim().length}/40
          </p>
        </div>

        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className={LEGEND_CLASS}>Who can join</legend>
          <LevelChoice
            name="league-visibility"
            checked={values.visibility}
            onSelect={(visibility) => onChange({ visibility })}
          />
          <p className="mt-2 font-ft-body text-[14px] font-medium leading-snug text-ft-ink/65">
            You can change this later in the league&apos;s settings.
          </p>
        </fieldset>

        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className={LEGEND_CLASS}>Table level</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {TABLE_LEVELS.map((level) => (
              <ChoiceCard
                key={level}
                name="league-table-level"
                value={level}
                checked={tableLevel(values) === level}
                onSelect={() => onLevelChange(level)}
                title={LEVEL_TITLE[level]}
                hint={TABLE_LEVEL_HINT[level]}
              />
            ))}
          </div>
        </fieldset>

        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className={LEGEND_CLASS}>Ruleset</legend>
          <div className={`grid gap-3 ${savedList.length > 0 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
            <ChoiceCard
              name="league-preset"
              value="standard"
              checked={values.ruleset === "standard"}
              onSelect={() => pickChoice("standard")}
              title="Standard"
              hint="2 resets, 5 mirrors, 7 lower-than, 10 burns."
            />
            <ChoiceCard
              name="league-preset"
              value="custom"
              checked={values.ruleset === "custom"}
              onSelect={() => pickChoice("custom")}
              title="Custom"
              hint="Standard plus special cards: put powers on any card, add jokers, or load Advanced from the marketplace."
            />
            {savedList.length > 0 && (
              <ChoiceCard
                name="league-preset"
                value="saved"
                checked={values.ruleset === "saved"}
                onSelect={() => pickChoice("saved")}
                title="Saved"
                hint={`Play one of your saved rulesets (${savedList.length} saved).`}
              />
            )}
          </div>
          {values.ruleset === "saved" && (
            <div className="mt-3">
              <SavedRulesetList
                list={savedList}
                savedId={values.saved?.id ?? null}
                onPick={loadSaved}
                onEditCopy={() => patchOf(editCopy(values))}
              />
            </div>
          )}
          {values.ruleset === "custom" && values.custom && (
            <div className="mt-3 space-y-3">
              <h3 className="font-ft-display text-[20px] leading-tight text-ft-ink">Special cards</h3>
              {save && <MarketplaceSection onUse={(custom) => patchOf(loadCustom(values, custom, null))} />}
              <CustomRulesetEditor value={values.custom} onChange={(custom) => onChange({ custom, saved: null })} />
              {save && (
                <SaveRulesetForm
                  ruleset={packageOf(values)}
                  savedName={null}
                  onSave={save}
                  onSaved={loadSaved}
                />
              )}
            </div>
          )}
        </fieldset>

        <TurnTimerPicker value={values.turnSeconds} onChange={(next) => onChange({ turnSeconds: next })} />

        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className={LEGEND_CLASS}>House rules</legend>
          <div className="space-y-2">
            <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={values.stealing}
                onChange={() => patchOf(setStealing(values, !values.stealing))}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-[8px] border-[3px] border-ft-ink bg-ft-face text-ft-ink peer-checked:bg-ft-gold peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ft-blue"
              >
                {values.stealing && (
                  <svg viewBox="0 0 16 16" width="16" height="16" fill="none">
                    <path d="M3 8.5l3.2 3L13 4.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              <span className="min-w-0">
                <span className="block font-ft-body text-[17px] font-bold leading-tight">{STEALING_RULE.title}</span>
                <span className="mt-0.5 block font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">
                  {STEALING_RULE.body}
                </span>
              </span>
            </label>
            {prisonRules.map((rule) => {
              const checked = !!values.prison[rule.key];
              return (
                <label key={rule.key} className="flex min-h-[44px] cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onTogglePrison(rule.key)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className="mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-[8px] border-[3px] border-ft-ink bg-ft-face text-ft-ink peer-checked:bg-ft-gold peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ft-blue"
                  >
                    {checked && (
                      <svg viewBox="0 0 16 16" width="16" height="16" fill="none">
                        <path
                          d="M3 8.5l3.2 3L13 4.5"
                          stroke="currentColor"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-ft-body text-[17px] font-bold leading-tight">
                      {rule.title}
                    </span>
                    <span className="mt-0.5 block font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">
                      {rule.body}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {error && <ErrorBox>{error}</ErrorBox>}

        <PillButton
          type="submit"
          disabled={submitting || values.name.trim().length === 0}
          aria-busy={submitting}
          className="w-full"
        >
          {submitting ? "Creating..." : "Start the league"}
        </PillButton>
      </form>

      {confirmingPublic && (
        <ConfirmSheet
          copy={{ ...GO_PUBLIC_COPY, confirm: "Create it Public", cancel: "Go back" }}
          inline={sheetInline}
          busy={submitting}
          error={error}
          onConfirm={() => onConfirmPublic?.()}
          onCancel={() => onCancelPublic?.()}
        />
      )}
    </div>
  );
}
