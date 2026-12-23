import { applyBossEdge } from "@/lib/journey/bossEdge";
import { LEVELS } from "@/lib/journey/levels";
import { starsForFinish } from "@/lib/journey/pass";
import { inventoryUsed } from "@/lib/journey/powerUps";
import { playGame } from "@/lib/journey/simulate";
import { journeyTable } from "@/lib/journey/table";
import { available, KINDS, trickGrant, type Trick } from "@/lib/journey/tricks";

export const games = 500;

export function cells() {
  return LEVELS.flatMap(level => {
    const kinds = available(level, KINDS);
    const loadouts: Trick[][] = [
      [],
      ...kinds.map(k => [k]),
      ...kinds.flatMap((k, i) => kinds.slice(i + 1).map(other => [k, other])),
    ];
    return loadouts.map(equipped => ({
      level: level.id, equipped, key: level.id + "/" + (equipped.join("+") || "none"),
    }));
  });
}

export function simulate({ level, equipped, key }: ReturnType<typeof cells>[number]) {
  const table = journeyTable(level, 1, () => 0, { equipped });
  if (!table || table.equipped?.join() !== equipped.join()) throw Error("Invalid loadout " + key);
  const playerIds = table.seats.map(s => s.profile_id);
  const spent = equipped.map(() => 0);
  let wins = 0, clears = 0;
  for (let i = 0; i < games; i++) {
    const seed = "story-" + level + "-" + i;
    const r = playGame({
      seed, config: table.config, playerIds, difficulty: table.difficulty,
      humanSkill: "average", humanSteals: 0.5, breakLoops: true,
      setup: state => applyBossEdge(state, 1, table.edge),
      equipped, powerUps: trickGrant(equipped),
    });
    if (!r.finished || r.botViolations || r.finishedOrder.length !== playerIds.length) {
      throw Error("Invalid simulation " + key + " at " + seed);
    }
    const used = inventoryUsed(table.brought, r.humanGrant, !!r.humanGrant?.startJokerDealt);
    equipped.forEach((k, index) => {
      if (k === "blockers" || k === "draws" || k === "startJokers" ? used[k] : r.story?.used.includes(k)) {
        spent[index]++;
      }
    });
    if (r.humanWon) wins++;
    if (table.level.boss ? r.humanWon : starsForFinish(r.finishedOrder, false, playerIds.length) > 0) clears++;
  }
  return [wins, clears, ...spent];
}
