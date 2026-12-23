import { mysteryTreatment, type MysteryTreatment } from "@/lib/avatarMystery";
import type { JourneyBot, JourneyLevel } from "./levels";

/**
 * Mystery previews on the journey screens (owner request 2026-11-20). A level's boss or opponent may
 * be a premium character (levels 8, 9, 10). On the level sheet, BEFORE the level is beaten, a
 * premium character the player has not unlocked is a blurred mystery with no name; once beaten (so
 * unlocked) it is sharp and named. During play the seats are never touched: the table stays
 * readable and fair, and the result screen shows the character sharp (it was just unlocked).
 * `unlocked` is the viewer's own set (`unlockedFromJourney(progress)`).
 */
export function opponentLook(bot: JourneyBot, unlocked: ReadonlySet<string>): MysteryTreatment {
  return mysteryTreatment(bot.avatar, bot.name, unlocked);
}

/** The speaker of an intro line as the level sheet prints it: a hidden premium opponent stays "???". */
export function speakerLabel(level: JourneyLevel, speaker: string, unlocked: ReadonlySet<string>): string {
  const bot = level.opponents.find((b) => b.name === speaker);
  return bot ? opponentLook(bot, unlocked).name : speaker;
}
