"use client";

import { useId, useState } from "react";
import { TimerIcon } from "./setupIcons";

/** The turn timer choices, in seconds (0 = no limit, the default). */
export const TURN_TIMER_CHOICES: readonly { value: number; label: string }[] = [
  { value: 0, label: "No limit" },
  { value: 10, label: "10 s" },
  { value: 30, label: "30 s" },
  { value: 60, label: "60 s" },
];

/** How a timer reads in the header: the choice's label, or a plain seconds / minutes text for an older value. */
export function turnTimerLabel(seconds: number): string {
  const choice = TURN_TIMER_CHOICES.find((c) => c.value === seconds);
  if (choice) return choice.label;
  return seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} s`;
}

/**
 * The turn timer as a fold-out, the same shape as House rules: a key that shows the current choice
 * and Show / Hide, opening into a radio group (round radios styled like the house-rule checkboxes).
 * Used by `/play`, practice setup and the league form. Sits on a cream card.
 */
export function TurnTimerPicker({
  value,
  onChange,
  defaultOpen = false,
}: {
  value: number;
  onChange: (seconds: number) => void;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const listId = useId();
  const name = useId();
  const limited = value > 0;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className="ft-press ft-press-sm relative flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-[14px] border-[3px] border-ft-ink bg-ft-face px-4 py-2.5 text-left font-ft-display text-[18px] text-ft-ink"
      >
        <span className="flex flex-wrap items-center gap-2">
          <TimerIcon />
          Turn timer
          <span
            className={`rounded-full border-[3px] border-ft-ink px-2.5 py-0.5 font-ft-body text-[14px] font-bold leading-none ${limited ? "bg-ft-gold" : "bg-ft-face"}`}
          >
            {turnTimerLabel(value)}
          </span>
        </span>
        <span className="font-ft-body text-[14px] font-bold uppercase tracking-[0.06em] text-ft-ink/60">
          {open ? "Hide" : "Show"}
        </span>
      </button>

      {open && (
        <fieldset id={listId} className="m-0 mt-4 min-w-0 border-0 p-0">
          <legend className="sr-only">Turn timer</legend>
          <ul className="space-y-1">
            {TURN_TIMER_CHOICES.map((choice) => {
              const checked = value === choice.value;
              return (
                <li key={choice.value}>
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-3 py-1.5">
                    <input
                      type="radio"
                      name={name}
                      value={choice.value}
                      checked={checked}
                      onChange={() => onChange(choice.value)}
                      className="peer sr-only"
                    />
                    <span className="grid size-6 flex-none place-items-center rounded-full border-[3px] border-ft-ink bg-ft-face peer-checked:bg-ft-gold peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ft-blue [&>span]:hidden peer-checked:[&>span]:block">
                      <span className="size-2 rounded-full bg-ft-ink" />
                    </span>
                    <span className="font-ft-body text-[17px] font-bold leading-tight">{choice.label}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}
    </div>
  );
}
