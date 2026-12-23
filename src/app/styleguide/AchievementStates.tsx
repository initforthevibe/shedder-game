import { AchievementsSection } from "@/components/account/AchievementsSection";
import { buildAchievements, type AchievementsData } from "@/lib/achievements/evaluate";
import type { PoolResult } from "@/lib/achievements/months";

/** Account-page achievements with sample results, so they render without Supabase. */

const ME = "p-me";
const NOW = new Date("2026-11-18T10:00:00Z");

let n = 0;
function row(profileId: string, finishedAt: string, position: number, wasShithead = false): PoolResult {
  n += 1;
  return { gameId: `s${n}`, profileId, position, points: [4, 2, 1, 0][position - 1] ?? 0, wasShithead, finishedAt };
}

/** DEV-595: the journey badges, from stored progress (sample times so the earned ones are dated). */
const times = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, "2026-11-10T12:00:00Z"]));
const withJourney = (progress: Record<number, 0 | 1 | 2 | 3>) => ({ progress, firstWonAt: times(10), updatedAt: times(10) });

function sample(): Record<string, AchievementsData> {
  const fresh = buildAchievements([], ME, { avatarPicked: false, onboarded: true }, NOW, 1, null, withJourney({}));

  const regular: PoolResult[] = [];
  for (let i = 0; i < 12; i += 1) {
    const day = String(5 + i).padStart(2, "0");
    regular.push(row(ME, `2026-10-${day}T12:00:00Z`, i % 3 === 0 ? 4 : 1, i % 3 === 0));
    regular.push(row("p-a", `2026-10-${day}T12:00:00Z`, 2));
  }
  regular.push(row(ME, "2026-11-17T12:00:00Z", 1), row(ME, "2026-11-18T08:00:00Z", 1));
  const mid = buildAchievements(regular, ME, { avatarPicked: true, onboarded: true }, NOW, 0, null, withJourney({ 1: 2, 2: 1, 3: 1, 4: 1, 5: 1 }));

  const veteran: PoolResult[] = [];
  for (let i = 0; i < 40; i += 1) {
    const day = String(1 + (i % 28)).padStart(2, "0");
    veteran.push(row(ME, `2026-0${3 + Math.floor(i / 10)}-${day}T12:00:00Z`, i % 2 === 0 ? 1 : 3));
  }
  const old = buildAchievements(veteran, ME, { avatarPicked: true, onboarded: true }, NOW, 3, null, withJourney({ 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3, 7: 3, 8: 3, 9: 3, 10: 3 }));

  return { "A new player": fresh, "In the thick of it": mid, "A long-time player": old };
}

export function AchievementStates() {
  const states = sample();
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      {Object.entries(states).map(([label, data]) => (
        <div key={label}>
          <p className="mb-2 font-ft-body text-[13px] font-bold uppercase tracking-wide text-ft-text/70">{label}</p>
          <div className="rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 pt-0 text-ft-ink shadow-[5px_6px_0_#0d0624]">
            <AchievementsSection data={data} />
          </div>
        </div>
      ))}
    </div>
  );
}
