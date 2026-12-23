import { describe, expect, it } from "vitest";
import { splitContact } from "../linkify";
import { CONTACT_EMAIL } from "../../../../content/legal";
import { PRIVACY } from "../../../../content/privacy";
import { TERMS } from "../../../../content/terms";

describe("splitContact", () => {
  it("leaves text without the address alone", () => {
    expect(splitContact("No address here.")).toEqual([{ kind: "text", text: "No address here." }]);
  });

  it("marks the address, keeping the text around it", () => {
    expect(splitContact(`Write to ${CONTACT_EMAIL}. Thanks.`)).toEqual([
      { kind: "text", text: "Write to " },
      { kind: "email", text: CONTACT_EMAIL },
      { kind: "text", text: ". Thanks." },
    ]);
  });

  it("handles the address alone and twice", () => {
    expect(splitContact(`${CONTACT_EMAIL} ${CONTACT_EMAIL}`)).toEqual([
      { kind: "email", text: CONTACT_EMAIL },
      { kind: "text", text: " " },
      { kind: "email", text: CONTACT_EMAIL },
    ]);
  });
});

describe("legal content", () => {
  it.each([PRIVACY, TERMS])("$title has a date, headings and no personal data", (doc) => {
    expect(doc.updated).toBe("4 December 2026");
    expect(doc.sections.length).toBeGreaterThan(5);
    const all = JSON.stringify(doc);
    expect(all).not.toMatch(/NL\d{2} ?BUNQ|NL859057331|1990/i);
    for (const s of doc.sections) expect(s.heading.length).toBeGreaterThan(0);
  });
});
