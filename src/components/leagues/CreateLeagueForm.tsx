"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PRISON_RULES } from "@/../content/rules";
import { PRISON_RULE_KEY } from "@/lib/game/config";
import { HOUSE_RULE_KEYS_HIDDEN, type TableLevel } from "@/lib/game/tableLevel";
import { capKindOf, leagueErrorMessage, readJson } from "@/lib/leagues/view";
import { track } from "@/lib/analytics/track";
import { analyticsRuleset, presetRuleset, rulesetInput, savedRulesetIdOf, setHouseRule, setLevel as setLevelOf } from "@/lib/game/customRuleset";
import { usePreferredStart, useSavedRulesets } from "@/lib/game/useSavedRulesets";
import {
  CreateLeagueFormView,
  type CreateLeagueValues,
  type PrisonRuleOption,
} from "./CreateLeagueFormView";

// The table level (Beginner / Expert) has its own control, so its rule is not in the house-rule list.
const PRISON_OPTIONS: PrisonRuleOption[] = PRISON_RULES.filter(
  (r) => r.digital && !HOUSE_RULE_KEYS_HIDDEN.includes(PRISON_RULE_KEY[r.title] ?? r.title),
).map((r) => ({
  key: PRISON_RULE_KEY[r.title] ?? r.title,
  title: r.title,
  body: r.body,
}));

/** State and the create call for /leagues/new; the markup lives in CreateLeagueFormView. */
export default function CreateLeagueForm() {
  const router = useRouter();

  const [values, setValues] = useState<CreateLeagueValues>({
    name: "",
    visibility: "invite_only",
    ruleset: "standard",
    custom: null,
    stealing: false,
    saved: null,
    turnSeconds: 0,
    prison: {},
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingPublic, setConfirmingPublic] = useState(false);
  // DEV-1164: the form opens on the preferred ruleset until the player touches the ruleset choice.
  const { onList, markTouched } = usePreferredStart(setValues);
  const savedRulesets = useSavedRulesets({ onList });

  function togglePrison(key: string) {
    setValues((prev) => setHouseRule(prev, key, !prev.prison[key]));
  }

  function setLevel(level: TableLevel) {
    setValues((prev) => setLevelOf(prev, level));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = values.name.trim();
    if (trimmed.length < 1 || trimmed.length > 40) {
      setError(leagueErrorMessage("create", 422));
      return;
    }
    setError(null);
    // Public exposes standings and live games to everyone with an account: ask once before creating it.
    if (values.visibility === "public") {
      setConfirmingPublic(true);
      return;
    }
    void create(false);
  }

  async function create(confirmPublic: boolean) {
    const trimmed = values.name.trim();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/leagues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          visibility: values.visibility,
          ...(values.visibility === "public" && confirmPublic ? { confirmPublic: true } : {}),
          ...rulesetInput(values.ruleset, values.custom ?? presetRuleset("standard"), values.stealing),
          ...(savedRulesetIdOf(values) ? { savedRulesetId: savedRulesetIdOf(values) } : {}),
          turnSeconds: values.turnSeconds,
          prison: values.prison,
        }),
      });
      const json = (await readJson(res)) as { id?: string } | null;
      if (!res.ok || !json?.id) {
        setError(leagueErrorMessage("create", res.status, res.status === 409 ? capKindOf(json) : null));
        // The server asks again (409 confirm_required) only if the sheet was skipped: show it.
        if (res.status === 409 && (json as { code?: unknown } | null)?.code === "confirm_required") setConfirmingPublic(true);
        else setConfirmingPublic(false);
        return;
      }
      track("league_created", { visibility: values.visibility, ruleset: analyticsRuleset(values.ruleset) });
      router.push(`/leagues/${json.id}`);
    } catch {
      setError(leagueErrorMessage("create", "network"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <CreateLeagueFormView
      values={values}
      prisonRules={PRISON_OPTIONS}
      onChange={(patch) => {
        if ("ruleset" in patch || "custom" in patch || "saved" in patch || "stealing" in patch) markTouched();
        setValues((prev) => ({ ...prev, ...patch }));
      }}
      onTogglePrison={togglePrison}
      onLevelChange={setLevel}
      submitting={submitting}
      error={error}
      onSubmit={handleSubmit}
      savedRulesets={savedRulesets}
      confirmingPublic={confirmingPublic}
      onConfirmPublic={() => void create(true)}
      onCancelPublic={() => {
        setConfirmingPublic(false);
        setError(null);
      }}
    />
  );
}
