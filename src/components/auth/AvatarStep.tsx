"use client";

import { useState } from "react";
import { STARTER_AVATARS, avatarUrl, type AvatarKey } from "@/lib/avatars";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { PillButton } from "@/components/ui/PillButton";
import { ERROR_CLASS } from "@/components/auth/fields";
import { saveAvatar } from "@/app/welcome/actions";

/** Step 3 body: the player's character, a shuffle button and the thirteen starters to choose from (locked characters are earned later, on the account page). */
export function AvatarStep({
  initialKey,
  next,
  error,
}: {
  initialKey: AvatarKey;
  next: string;
  error?: string | null;
}) {
  const [selected, setSelected] = useState<AvatarKey>(initialKey);
  const current = STARTER_AVATARS.find((a) => a.key === selected) ?? STARTER_AVATARS[0];

  function shuffle() {
    // Event handler, not render: always lands on a different character.
    const others = STARTER_AVATARS.filter((a) => a.key !== selected);
    setSelected(others[Math.floor(Math.random() * others.length)].key);
  }

  return (
    <form action={saveAvatar}>
      <input type="hidden" name="next" value={next} />
      {error && (
        <div role="alert" className={ERROR_CLASS}>
          {error}
        </div>
      )}
      <div className="mb-6 flex flex-col items-center gap-3">
        <AvatarRing src={avatarUrl(current.key) ?? ""} alt="" size={144} />
        <p
          aria-live="polite"
          className="text-center font-ft-display text-[24px] leading-tight"
        >
          {current.name}
        </p>
      </div>
      <fieldset className="m-0 mb-6 min-w-0 border-0 p-0">
        <legend className="mb-3 p-0 font-ft-body text-[16px] font-bold">Pick your character</legend>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {STARTER_AVATARS.map(({ key, name }) => (
            <label key={key} className="flex w-full cursor-pointer flex-col items-center gap-1">
              <input
                type="radio"
                name="avatar"
                value={key}
                checked={selected === key}
                onChange={() => setSelected(key)}
                className="peer sr-only"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={avatarUrl(key) ?? undefined}
                alt=""
                width={64}
                height={64}
                className="h-16 w-16 rounded-full border-[3px] border-ft-ink bg-ft-gold object-cover transition-shadow peer-checked:ring-[4px] peer-checked:ring-ft-blue peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ft-blue"
              />
              <span className="text-center font-ft-body text-[13px] font-bold leading-tight peer-checked:text-ft-blue">
                {name}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-4">
        <PillButton type="submit" className="w-full">
          Keep {current.name}
        </PillButton>
        <PillButton variant="secondary" size="sm" onClick={shuffle} className="w-full">
          Shuffle
        </PillButton>
      </div>
    </form>
  );
}
