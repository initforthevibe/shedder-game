import { AVATARS, avatarRarity, avatarUrl, isLockedAvatarKey, type AvatarKey } from "@/lib/avatars";
import { MysteryMark } from "@/components/ui/MysteryMark";
import { mysteryTreatment } from "@/lib/avatarMystery";
import { UNLOCK_HINT } from "@/lib/journey/unlocks";
import { ringClassFor } from "@/lib/avatarRing";

/**
 * The character picker (DEV-595): every character, the ones the account owns selectable and the
 * locked ones greyed with how to unlock them ("Beat level 8 of the Journey"). A radio group named
 * `avatar`, so it posts with the account form; the server checks the unlock again on every save.
 * Without `owned` only the starters are open. Owned legendary, mythic and monthly characters wear
 * their ring here too. A premium character (legendary, mythic) that is still locked is a mystery:
 * blurred under a "?" with "???" for a name, the unlock hint kept (see avatarMystery.ts).
 */
export function CharacterPicker({
  selectedKey,
  owned,
}: {
  selectedKey: AvatarKey | null;
  owned?: ReadonlySet<string>;
}) {
  return (
    <fieldset className="m-0 mb-6 min-w-0 border-0 p-0">
      <legend className="mb-3 p-0 font-ft-body text-[16px] font-bold">Pick your character</legend>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {AVATARS.map(({ key, name }) => {
          const locked = isLockedAvatarKey(key) && !(owned?.has(key) ?? false);
          const look = mysteryTreatment(key, name, owned);
          return (
            <label
              key={key}
              className={`flex w-full flex-col items-center gap-1 ${locked ? "cursor-not-allowed" : "cursor-pointer"}`}
            >
              <input
                type="radio"
                name="avatar"
                value={key}
                defaultChecked={key === selectedKey}
                disabled={locked}
                className="peer sr-only"
              />
              <span
                className={`relative block h-16 w-16 rounded-full transition-shadow peer-checked:outline-[4px] peer-checked:outline-offset-[3px] peer-checked:outline-ft-blue peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ft-blue ${
                  look.mystery ? "ft-mystery border-[3px] border-ft-ink bg-ft-gold" : ""
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={avatarUrl(key) ?? undefined}
                  alt={look.mystery ? look.alt : ""}
                  width={64}
                  height={64}
                  className={`h-16 w-16 rounded-full object-cover ${
                    look.mystery ? "" : `border-[3px] border-ft-ink bg-ft-gold ${locked ? "opacity-45 grayscale" : ringClassFor(avatarRarity(key))}`
                  }`}
                />
                {look.mystery && <MysteryMark />}
              </span>
              <span className="text-center font-ft-body text-[13px] font-bold leading-tight peer-checked:text-ft-blue">
                {look.name}
              </span>
              {locked && isLockedAvatarKey(key) && (
                <span data-locked-hint className="text-center font-ft-body text-[11px] font-bold leading-tight text-ft-ink/65">
                  {UNLOCK_HINT[key]}
                </span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
