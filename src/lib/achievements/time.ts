/** Calendar time for achievements, in one fixed zone so a month or a day means the same to everyone. */
export const ACHIEVEMENT_TZ = "Europe/Amsterdam";

const FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: ACHIEVEMENT_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "YYYY-MM-DD" of an instant in Amsterdam. Throws on an invalid date. */
export function dayKey(instant: Date | string): string {
  const d = typeof instant === "string" ? new Date(instant) : instant;
  if (Number.isNaN(d.getTime())) throw new RangeError("invalid date");
  const parts = FORMAT.formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** "YYYY-MM" of an instant in Amsterdam. */
export function monthKey(instant: Date | string): string {
  return dayKey(instant).slice(0, 7);
}

/** Whole days since 1970-01-01 for a "YYYY-MM-DD" key (the key is a plain calendar date, no zone). */
export function dayNumber(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}
