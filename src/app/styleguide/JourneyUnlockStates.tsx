import { CharacterPicker } from "@/components/account/CharacterPicker";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { AVATARS, avatarRarity, avatarUrl } from "@/lib/avatars";
import { unlockedCharacters } from "@/lib/journey/unlocks";
import type { JourneyProgress } from "@/lib/journey/progress";

/** DEV-595: the rarity rings and the character picker with locked and owned characters. Sample data only. */

const ALL: JourneyProgress = { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3, 7: 3, 8: 3, 9: 3, 10: 3 };
const SOME: JourneyProgress = { 1: 2, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 };

const PICKER_STATES: { label: string; owned: ReadonlySet<string> }[] = [
  { label: "A new player", owned: unlockedCharacters({ journey: {}, monthAwards: [] }) },
  { label: "Level 8 beaten, won a month", owned: unlockedCharacters({ journey: SOME, monthAwards: [{ kind: "monthWin" }] }) },
  { label: "Everything unlocked", owned: unlockedCharacters({ journey: ALL, monthAwards: [{ kind: "monthWin" }, { kind: "shitheadOfMonth" }] }) },
];

export function JourneyUnlockStates() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="mb-3 font-ft-body text-[13px] font-bold uppercase tracking-wide text-ft-text/70">
          Rings: starter (none), monthly (silver), legendary (gold), mythic (shimmering gold)
        </p>
        <ul className="m-0 flex list-none flex-wrap gap-5 p-0">
          {["frog", "r2p2", "champ", "plunger", "cardshark", "reaper", "lordshithead", "goose"].map((key) => (
            <li key={key} className="flex flex-col items-center gap-2" data-ring={avatarRarity(key)}>
              <AvatarRing src={avatarUrl(key) ?? ""} alt="" size={72} bg="#6b3fa0" />
              <span className="font-ft-body text-[13px] font-bold text-ft-text">
                {AVATARS.find((a) => a.key === key)?.name} ({avatarRarity(key)})
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mb-3 font-ft-body text-[13px] font-bold uppercase tracking-wide text-ft-text/70">
          Mystery characters (premium, not unlocked): blurred, darkened, a ? on top, no ring, neutral alt; same frame and size as the sharp one. Per row: mystery at 44, 60 and 72, then the unlocked one at 72 for comparison.
        </p>
        <ul className="m-0 flex list-none flex-wrap gap-6 p-0">
          {["cardshark", "reaper", "lordshithead", "goose"].map((key) => (
            <li key={key} className="flex items-end gap-3" data-mystery-key={key}>
              {[44, 60, 72].map((size) => (
                <AvatarRing key={size} src={avatarUrl(key) ?? ""} alt="" size={size} bg="#6b3fa0" mystery />
              ))}
              <AvatarRing src={avatarUrl(key) ?? ""} alt="" size={72} bg="#6b3fa0" />
            </li>
          ))}
        </ul>
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {PICKER_STATES.map(({ label, owned }) => (
          <div key={label}>
            <p className="mb-2 font-ft-body text-[13px] font-bold uppercase tracking-wide text-ft-text/70">{label}</p>
            <div className="rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 pb-0 text-ft-ink shadow-[5px_6px_0_#0d0624]">
              <CharacterPicker selectedKey="frog" owned={owned} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
