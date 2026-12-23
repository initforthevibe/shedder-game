"use client";

/**
 * An on/off row: a key with its label on the left and a switch on the right (`role="switch"`).
 * Used in the table menu (Sound, Tips) and the Hand panel (Group same ranks). `tone="card"` is for
 * the cream account card (the account page's Tips switch); the default sits on the dark felt.
 */
export function FeltSwitch({
  label,
  on,
  onToggle,
  tone = "table",
}: {
  label: string;
  on: boolean;
  onToggle: () => void;
  tone?: "table" | "card";
}) {
  const card = tone === "card";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className={`ft-press ft-press-sm relative flex min-h-[48px] w-full cursor-pointer items-center justify-between rounded-full border-[3px] border-ft-ink ${card ? "bg-ft-face" : "bg-ft-panel"} px-5 py-1.5`}
    >
      <span className={`font-ft-display text-[18px] ${card ? "text-ft-ink" : "text-ft-text"}`}>{label}</span>
      <span className="flex items-center gap-2.5">
        <span aria-hidden className={`font-ft-display text-[15px] ${card ? "text-ft-ink/80" : "text-ft-text/85"}`}>{on ? "On" : "Off"}</span>
        <span aria-hidden className={`relative h-8 w-14 rounded-full border-[3px] border-ft-ink transition-colors ${on ? "bg-ft-teal" : "bg-ft-hero"}`}>
          <span
            className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full border-2 border-ft-ink bg-ft-cream transition-transform motion-reduce:transition-none ${on ? "translate-x-6" : "translate-x-0"}`}
          />
        </span>
      </span>
    </button>
  );
}
