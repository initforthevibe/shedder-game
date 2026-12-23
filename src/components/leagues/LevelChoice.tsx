import { LEAGUE_VISIBILITIES, VISIBILITY_HELP, VISIBILITY_LABEL, type LeagueVisibility } from "@/lib/leagues/privacy";

/** Look of one choice card; the real radio is the `peer` before it. Same face as the create form's other choices. */
const FACE =
  "block min-h-[44px] rounded-[16px] border-[3px] border-ft-ink bg-ft-face px-4 py-3 text-ft-ink transition-colors hover:bg-ft-cream peer-checked:bg-ft-gold peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ft-blue peer-disabled:opacity-60";

/**
 * The three levels as radio cards (Invite only, By request, Public) with their plain-language help.
 * Used by the create form and the admin's settings card. `checked` is the controlled level: in the
 * settings card it stays on the saved level until a change is confirmed.
 */
export function LevelChoice({
  name,
  checked,
  onSelect,
  disabled = false,
}: {
  name: string;
  checked: LeagueVisibility;
  onSelect: (level: LeagueVisibility) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-3 min-[900px]:grid-cols-3">
      {LEAGUE_VISIBILITIES.map((level) => (
        <label key={level} className={`block ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}>
          <input
            type="radio"
            name={name}
            value={level}
            checked={checked === level}
            disabled={disabled}
            onChange={() => onSelect(level)}
            className="peer sr-only"
          />
          <span className={FACE}>
            <span className="block font-ft-display text-[20px] leading-tight">{VISIBILITY_LABEL[level]}</span>
            <span className="mt-1 block font-ft-body text-[15px] font-medium leading-snug">{VISIBILITY_HELP[level]}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
