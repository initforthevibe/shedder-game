"use client";

import { useId, useState } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { ERROR_CLASS, INPUT_CLASS } from "@/components/auth/fields";
import { RULESET_NAME_MAX, rulesetLine, rulesetNameProblem, savedRulesetErrorMessage, type CustomRuleset, type SavedRuleset } from "@/lib/game/customRuleset";
import type { SaveResult } from "@/lib/game/useSavedRulesets";

/**
 * The Saved card's list (DEV-1164): every saved ruleset as a radio row with what it plays and a
 * "Preferred" chip on the account's preferred one, plus "Edit a copy" (Custom with that table).
 */
export function SavedRulesetList({
  list,
  savedId,
  onPick,
  onEditCopy,
}: {
  list: SavedRuleset[];
  /** The saved ruleset chosen, or null. */
  savedId: string | null;
  onPick: (saved: SavedRuleset) => void;
  onEditCopy: () => void;
}) {
  const name = useId();
  if (list.length === 0) return null;
  return (
    <div className="space-y-3">
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="mb-1.5 p-0 font-ft-display text-[20px] text-ft-ink">Your rulesets</legend>
        <ul className="space-y-2">
          {list.map((r) => {
            const on = r.id === savedId;
            return (
              <li key={r.id}>
                <label className="block">
                  <input type="radio" name={name} value={r.id} checked={on} onChange={() => onPick(r)} className="peer sr-only" />
                  <span
                    data-on={on}
                    className={`ft-press ft-press-sm relative flex min-h-[44px] w-full cursor-pointer flex-col rounded-[14px] border-[3px] border-ft-ink px-4 py-2 text-left text-ft-ink peer-focus-visible:outline-[3px] peer-focus-visible:outline-solid peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ft-blue ${on ? "bg-ft-gold" : "bg-ft-face"}`}
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="break-words font-ft-display text-[19px] leading-tight">{r.name}</span>
                      {r.preferred && (
                        <span className="rounded-full border-[3px] border-ft-ink bg-ft-teal px-2 py-0.5 font-ft-body text-[12px] font-bold leading-none">
                          Preferred
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 font-ft-body text-[14px] font-medium leading-snug text-ft-ink/75">{rulesetLine(r.ruleset)}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <button
        type="button"
        onClick={onEditCopy}
        className="min-h-[44px] cursor-pointer font-ft-body text-[15px] font-bold text-ft-ink underline decoration-2 underline-offset-2"
      >
        Edit a copy
      </button>
    </div>
  );
}

/**
 * Below the Custom editor: save the table under a name, or the name it is saved as. Lives inside
 * the setup form, so Enter in the name field saves instead of starting the table.
 */
export function SaveRulesetForm({
  ruleset,
  savedName,
  onSave,
  onSaved,
}: {
  ruleset: CustomRuleset;
  /** The name the editor's table is saved as, or null for an unsaved table. */
  savedName: string | null;
  onSave: (name: string, ruleset: CustomRuleset) => Promise<SaveResult>;
  onSaved: (saved: SavedRuleset) => void;
}) {
  const id = useId();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (savedName !== null) {
    return (
      <p role="status" className="rounded-[12px] border-[3px] border-ft-ink bg-ft-teal px-3 py-2 font-ft-body text-[15px] font-bold leading-snug text-ft-ink">
        {`Saved as “${savedName}”. The table plays under this name.`}
      </p>
    );
  }

  async function save() {
    if (saving) return;
    if (rulesetNameProblem(name)) {
      setError(savedRulesetErrorMessage(422));
      return;
    }
    setSaving(true);
    setError(null);
    const result = await onSave(name, ruleset);
    setSaving(false);
    if (result.ok) {
      setName("");
      onSaved(result.saved);
    } else {
      setError(result.error);
    }
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-ft-display text-[20px] text-ft-ink">
        Save this ruleset
      </label>
      <div className="flex flex-col gap-3 min-[400px]:flex-row min-[400px]:items-start">
        <input
          id={id}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void save();
            }
          }}
          maxLength={RULESET_NAME_MAX}
          placeholder="Friday chaos"
          autoComplete="off"
          className={`${INPUT_CLASS} min-w-0 flex-1`}
        />
        <PillButton variant="go" onClick={() => void save()} disabled={saving} aria-busy={saving} className="flex-none">
          {saving ? "Saving..." : "Save"}
        </PillButton>
      </div>
      <p className="mt-1.5 font-ft-body text-[14px] font-medium leading-snug text-ft-ink/70">
        Saved rulesets show up under Saved and on your account page. Not needed to play it now.
      </p>
      {error && (
        <div role="alert" className={`${ERROR_CLASS} mt-3`}>
          {error}
        </div>
      )}
    </div>
  );
}
