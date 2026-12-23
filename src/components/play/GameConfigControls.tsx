"use client";

import { useId, useState, type JSX } from "react";
import { PRISON_RULES, STEALING_RULE } from "@/../content/rules";
import { PRISON_RULE_KEY } from "@/lib/game/config";
import {
  HOUSE_RULE_KEYS_HIDDEN,
  TABLE_LEVEL_HINT,
  tableLevel,
  type TableLevel,
} from "@/lib/game/tableLevel";
import { LABEL_CLASS } from "@/components/auth/fields";
import { HouseRulesIcon, LevelIcon, RulesetIcon } from "./setupIcons";
import { TurnTimerPicker } from "./TurnTimerPicker";
import { CustomRulesetEditor } from "./CustomRulesetEditor";
import { SaveRulesetForm, SavedRulesetList } from "./SavedRulesetPanel";
import { MarketplaceSection } from "./MarketplaceSection";
import type { SavedRulesetsControl } from "@/lib/game/useSavedRulesets";
import {
  loadCustom,
  pickRuleset,
  editCopy,
  pickSaved,
  setStealing,
  setHouseRule,
  setLevel,
  packageOf,
  type GameConfigState,
  type SetupChoice,
} from "@/lib/game/customRuleset";

export type { GameConfigState } from "@/lib/game/customRuleset";

// Only the "digital" prison rules are offered, and not the one that has its own control (the table level).
const HOUSE_RULES = PRISON_RULES.filter(
  (r) => r.digital && !HOUSE_RULE_KEYS_HIDDEN.includes(PRISON_RULE_KEY[r.title] ?? r.title),
);

const LEVEL_OPTIONS: { level: TableLevel; label: string }[] = [
  { level: "beginner", label: "Beginner" },
  { level: "expert", label: "Expert" },
];

/**
 * The ruleset cards. The marketplace clause shows only where the marketplace is (not in practice);
 * Saved only when the player has saved rulesets (DEV-1164).
 */
export function rulesetOptions(withMarketplace: boolean, savedCount: number): { value: SetupChoice; label: string; hint: string }[] {
  const saved: { value: SetupChoice; label: string; hint: string }[] =
    savedCount > 0
      ? [{ value: "saved", label: "Saved", hint: `Play one of your saved rulesets (${savedCount} saved).` }]
      : [];
  return [
    { value: "standard", label: "Standard", hint: "2 resets, 5 mirrors, 7 lower-than, 10 burns." },
    {
      value: "custom",
      label: "Custom",
      hint: withMarketplace
        ? "Standard plus special cards: put powers on any card, add jokers, or load Advanced from the marketplace."
        : "Standard plus special cards: put powers on any card or add jokers.",
    },
    ...saved,
  ];
}

export interface GameConfigControlsProps {
  allowTricks?: boolean;
  value: GameConfigState;
  onChange: (next: GameConfigState) => void;
  /** Start with the house-rule list open (the style guide shows it open). */
  defaultHouseRulesOpen?: boolean;
  /**
   * The signed-in player's saved rulesets: the Saved card lists them; with `save` (not in practice)
   * Custom also offers the marketplace and "Save this ruleset". Left out for signed-out practice.
   */
  savedRulesets?: SavedRulesetsControl;
}

// h-full: every card in a row is as tall as the tallest (the grid row stretches the labels);
// justify-start keeps the titles on one line across the row.
const CARD_CLASS =
  "ft-press ft-press-sm relative flex h-full min-h-[44px] w-full cursor-pointer flex-col items-start justify-start rounded-[14px] border-[3px] border-ft-ink px-4 py-2.5 text-left text-ft-ink peer-focus-visible:outline-[3px] peer-focus-visible:outline-solid peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ft-blue";

/**
 * A real radio group: visually hidden radios in labels inside a fieldset, so arrow keys, "1 of 2" and
 * form semantics come for free. The selected card rests pressed in (`data-on`, see globals.css).
 */
export function RadioCards<T extends string>({
  legend,
  icon,
  value,
  options,
  onSelect,
}: {
  legend: string;
  icon?: React.ReactNode;
  value: T;
  options: { value: T; label: string; hint: string }[];
  onSelect: (next: T) => void;
}) {
  const grid = options.length === 3 ? "min-[440px]:grid-cols-3" : "min-[440px]:grid-cols-2";
  const name = useId();
  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className={`${LABEL_CLASS} p-0`}>
        <span className="flex items-center gap-2">
          {icon}
          {legend}
        </span>
      </legend>
      <div className={`grid gap-3 ${grid}`}>
        {options.map((opt) => {
          const on = value === opt.value;
          return (
            <label key={opt.value} className="block h-full">
              <input
                type="radio"
                name={name}
                value={opt.value}
                checked={on}
                onChange={() => onSelect(opt.value)}
                className="peer sr-only"
              />
              <span data-on={on} className={`${CARD_CLASS} ${on ? "bg-ft-gold" : "bg-ft-face"}`}>
                <span className="font-ft-display text-[22px] leading-tight">{opt.label}</span>
                <span className="font-ft-body text-[15px] font-medium leading-snug">{opt.hint}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Felt form controls for a room's rules: table level, ruleset, turn timer and house rules. Sits on a cream card. */
export default function GameConfigControls({
  value,
  onChange,
  allowTricks = true,
  defaultHouseRulesOpen = false,
  savedRulesets,
}: GameConfigControlsProps): JSX.Element {
  const { ruleset, turnSeconds, prison } = value;
  const savedList = savedRulesets?.list ?? [];
  const save = savedRulesets?.save;
  const [houseRulesOpen, setHouseRulesOpen] = useState(defaultHouseRulesOpen);
  const listId = useId();
  const level = tableLevel({ prison });
  const activeCount = HOUSE_RULES.filter((r) => prison[PRISON_RULE_KEY[r.title] ?? r.title]).length + (value.stealing ? 1 : 0) + (allowTricks && value.tableTricks ? 1 : 0);

  return (
    <div className="space-y-6">
      {/* Beginner / Expert: one room setting, the same for everyone at the table */}
      <RadioCards
        legend="Table level"
        icon={<LevelIcon />}
        value={level}
        options={LEVEL_OPTIONS.map((o) => ({ value: o.level, label: o.label, hint: TABLE_LEVEL_HINT[o.level] }))}
        onSelect={(next) => onChange(setLevel(value, next))}
      />

      <div className="space-y-3">
        <RadioCards
          legend="Ruleset"
          icon={<RulesetIcon />}
          value={ruleset}
          options={rulesetOptions(save !== undefined, savedList.length)}
          onSelect={(next) => onChange(pickRuleset(value, next, savedList))}
        />
        {ruleset === "saved" && (
          <SavedRulesetList
            list={savedList}
            savedId={value.saved?.id ?? null}
            onPick={(saved) => onChange(pickSaved(value, saved))}
            onEditCopy={() => onChange(editCopy(value))}
          />
        )}
        {ruleset === "custom" && value.custom && (
          <>
            <h3 className="font-ft-display text-[20px] leading-tight text-ft-ink">Special cards</h3>
            {/* A marketplace table is not in your account: it loads as an unsaved one. */}
            {save && <MarketplaceSection onUse={(custom) => onChange(loadCustom(value, custom, null))} />}
            {/* Any edit keeps it an unsaved table (no name, plays as "Custom"). */}
            <CustomRulesetEditor value={value.custom} onChange={(custom) => onChange({ ...value, custom, saved: null })} />
            {save && (
              <SaveRulesetForm
                ruleset={packageOf(value)}
                savedName={null}
                onSave={save}
                onSaved={(saved) => onChange(pickSaved(value, saved))}
              />
            )}
          </>
        )}
      </div>

      <TurnTimerPicker value={turnSeconds} onChange={(next) => onChange({ ...value, turnSeconds: next })} />

      {/* House rules: collapsed by default */}
      <div>
        <button
          type="button"
          aria-expanded={houseRulesOpen}
          aria-controls={listId}
          onClick={() => setHouseRulesOpen((o) => !o)}
          className="ft-press ft-press-sm relative flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-[14px] border-[3px] border-ft-ink bg-ft-face px-4 py-2.5 text-left font-ft-display text-[18px] text-ft-ink"
        >
          <span className="flex flex-wrap items-center gap-2">
            <HouseRulesIcon />
            House rules
            {activeCount > 0 && (
              <span className="rounded-full border-[3px] border-ft-ink bg-ft-gold px-2.5 py-0.5 font-ft-body text-[14px] font-bold leading-none">
                {activeCount} on
              </span>
            )}
          </span>
          <span className="font-ft-body text-[14px] font-bold uppercase tracking-[0.06em] text-ft-ink/60">
            {houseRulesOpen ? "Hide" : "Show"}
          </span>
        </button>

        {houseRulesOpen && (
          <ul id={listId} className="mt-4 space-y-1">
            {allowTricks && (
              <li>
                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 py-1.5">
                  <input
                    type="checkbox"
                    checked={!!value.tableTricks}
                    onChange={e => onChange({ ...value, tableTricks: e.target.checked })}
                    className="mt-0.5 size-6 shrink-0 cursor-pointer accent-ft-gold"
                  />
                  <span>
                    <span className="block font-ft-body text-[17px] font-bold leading-tight">Tricks</span>
                    <span className="mt-0.5 block font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">
                      Each player chooses two Tricks before the deal. Use each once per game.
                    </span>
                  </span>
                </label>
              </li>
            )}
            <li key="stealing">
              <label className="flex min-h-[44px] cursor-pointer items-start gap-3 py-1.5">
                <input
                  type="checkbox"
                  checked={value.stealing}
                  onChange={() => onChange(setStealing(value, !value.stealing))}
                  className="peer sr-only"
                />
                <span className="mt-0.5 grid size-6 flex-none place-items-center rounded-[8px] border-[3px] border-ft-ink bg-ft-face text-ft-ink peer-checked:bg-ft-gold peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ft-blue [&>svg]:hidden peer-checked:[&>svg]:block">
                  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
                    <path d="M2.5 8.5l3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="min-w-0">
                  <span className="block font-ft-body text-[17px] font-bold leading-tight">{STEALING_RULE.title}</span>
                  <span className="mt-0.5 block font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">
                    {STEALING_RULE.body}
                  </span>
                </span>
              </label>
            </li>
            {HOUSE_RULES.map((rule) => {
              const key = PRISON_RULE_KEY[rule.title] ?? rule.title;
              const checked = !!prison[key];
              return (
                <li key={key}>
                  <label className="flex min-h-[44px] cursor-pointer items-start gap-3 py-1.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onChange(setHouseRule(value, key, !prison[key]))}
                      className="peer sr-only"
                    />
                    <span className="mt-0.5 grid size-6 flex-none place-items-center rounded-[8px] border-[3px] border-ft-ink bg-ft-face text-ft-ink peer-checked:bg-ft-gold peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ft-blue [&>svg]:hidden peer-checked:[&>svg]:block">
                      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
                        <path d="M2.5 8.5l3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <span className="min-w-0">
                      <span className="block font-ft-body text-[17px] font-bold leading-tight">{rule.title}</span>
                      <span className="mt-0.5 block font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">
                        {rule.body}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
