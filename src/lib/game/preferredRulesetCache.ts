import { customRulesetShapeProblem, rulesetNameProblem, type SavedRuleset } from "./customRuleset";
import { isRulesetId } from "./savedRulesets";

/**
 * The device's copy of the player's preferred ruleset (DEV-1164), so a setup can open on it at once
 * (practice included) before the account answers. Refreshed or cleared after every successful
 * saved-rulesets read; read only while signed in, and only for the account that wrote it (a shared
 * device never shows one player's ruleset to another). A device preference like the sound switches.
 */
export const PREFERRED_RULESET_KEY = "shithead.preferredRuleset";

/** The cached preferred ruleset of `ownerId`, or null for another account, or anything malformed (never throws). */
export function parseCachedPreferred(raw: string | null, ownerId: string): SavedRuleset | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Record<string, unknown> | null;
    if (!v || typeof v !== "object" || v.owner !== ownerId) return null;
    if (!isRulesetId(v.id) || rulesetNameProblem(v.name) || customRulesetShapeProblem(v.ruleset)) return null;
    return { id: v.id, name: v.name as string, ruleset: v.ruleset as SavedRuleset["ruleset"], preferred: true };
  } catch {
    return null;
  }
}

export function readCachedPreferred(ownerId: string): SavedRuleset | null {
  try {
    return parseCachedPreferred(window.localStorage.getItem(PREFERRED_RULESET_KEY), ownerId);
  } catch {
    return null;
  }
}

/** Stores the preferred ruleset (owner, id, name and table), or removes the key for Standard. */
export function writeCachedPreferred(ownerId: string, saved: SavedRuleset | null): void {
  try {
    if (saved) {
      window.localStorage.setItem(
        PREFERRED_RULESET_KEY,
        JSON.stringify({ owner: ownerId, id: saved.id, name: saved.name, ruleset: saved.ruleset }),
      );
    } else {
      window.localStorage.removeItem(PREFERRED_RULESET_KEY);
    }
  } catch {
    // Storage off (private mode): the setup simply waits for the account.
  }
}
