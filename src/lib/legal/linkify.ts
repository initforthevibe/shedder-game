import { CONTACT_EMAIL } from "../../../content/legal";

export type LegalPart = { kind: "text"; text: string } | { kind: "email"; text: string };

/** Splits a paragraph so the contact address can be rendered as a mailto link. Pure. */
export function splitContact(text: string): LegalPart[] {
  const parts: LegalPart[] = [];
  let rest = text;
  for (;;) {
    const at = rest.indexOf(CONTACT_EMAIL);
    if (at === -1) break;
    if (at > 0) parts.push({ kind: "text", text: rest.slice(0, at) });
    parts.push({ kind: "email", text: CONTACT_EMAIL });
    rest = rest.slice(at + CONTACT_EMAIL.length);
  }
  if (rest) parts.push({ kind: "text", text: rest });
  return parts;
}
