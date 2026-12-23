import { displayNameProblem } from "@/lib/chat/filter";

/** The error code for a player name that cannot be used (length, then the content filter), or null. */
export function nameProblemCode(name: string): "name_length" | "name_not_allowed" | null {
  if (name.length < 1 || name.length > 24) return "name_length";
  return displayNameProblem(name) ? "name_not_allowed" : null;
}
