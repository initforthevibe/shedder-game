import { describe, expect, it } from "vitest";
import { containsBlockedTerm, displayChatText, displayNameProblem, filterChatText, maskBlockedTerms } from "../filter";

describe("filterChatText", () => {
  it("lets casual swearing through: the game is called what it is called", () => {
    for (const t of ["shithead!", "you absolute shit", "damn that is a bad pile", "fuck, again?"]) {
      expect(filterChatText(t)).toEqual({ kind: "ok", text: t });
    }
  });

  it("masks slurs with asterisks of the same length, in any spelling", () => {
    expect(filterChatText("you retard")).toEqual({ kind: "ok", text: "you ******" });
    expect(maskBlockedTerms("n1gg3r please")).toBe("****** please");
    expect(maskBlockedTerms("F.A.G.G.O.T")).toBe("***********");
    expect(maskBlockedTerms("n i g g a")).toBe("* * * * *");
  });

  it("does not read a term out of two innocent words", () => {
    expect(containsBlockedTerm("it took ike a while")).toBe(false);
    expect(containsBlockedTerm("a bike race")).toBe(false);
  });

  it("refuses links", () => {
    for (const t of ["https://x.com/a", "go to www.example", "check shithead.eu", "look at example.com now", "HTTP://EVIL"]) {
      expect(filterChatText(t)).toEqual({ kind: "rejected", problem: "link" });
    }
  });

  it("refuses email addresses and phone numbers", () => {
    expect(filterChatText("mail me bob@example")).toEqual({ kind: "rejected", problem: "contact" });
    expect(filterChatText("bob [at] gmail")).toEqual({ kind: "rejected", problem: "contact" });
    expect(filterChatText("call 06 12345678")).toEqual({ kind: "rejected", problem: "contact" });
    expect(filterChatText("+31 6 3194 1595")).toEqual({ kind: "rejected", problem: "contact" });
    expect(filterChatText("(020) 123-4567")).toEqual({ kind: "rejected", problem: "contact" });
  });

  it("leaves ordinary numbers alone", () => {
    expect(filterChatText("I have 3 aces and a 10")).toEqual({ kind: "ok", text: "I have 3 aces and a 10" });
    expect(filterChatText("round 12 of 20, score 4 - 2")).toEqual({ kind: "ok", text: "round 12 of 20, score 4 - 2" });
  });

  it("trims and cuts to 200 characters", () => {
    const r = filterChatText("  " + "a".repeat(300) + "  ");
    expect(r.kind === "ok" && r.text.length).toBe(200);
  });
});

describe("displayChatText (second pass for older clients)", () => {
  it("masks a slur and replaces what would be refused", () => {
    expect(displayChatText("hello retard")).toBe("hello ******");
    expect(displayChatText("visit www.spam.example")).toBe("[removed]");
    expect(displayChatText("plain text")).toBe("plain text");
  });
});

describe("displayNameProblem", () => {
  it("accepts ordinary names, even rude-sounding ones", () => {
    expect(displayNameProblem("Pascal")).toBeNull();
    expect(displayNameProblem("Shithead Supreme")).toBeNull();
    expect(displayNameProblem("Mike")).toBeNull();
  });
  it("refuses slurs, links and addresses", () => {
    expect(displayNameProblem("fagg0t")).not.toBeNull();
    expect(displayNameProblem("shithead.eu")).not.toBeNull();
    expect(displayNameProblem("me@x")).not.toBeNull();
  });
});
