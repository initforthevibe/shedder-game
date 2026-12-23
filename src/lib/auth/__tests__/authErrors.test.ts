import { describe, expect, it } from "vitest";
import { AUTH_ERRORS, authErrorMessage } from "../authErrors";
import { COOLDOWN_MESSAGE } from "../magicLink";

describe("authErrorMessage", () => {
  it("maps each known code to its message", () => {
    expect(authErrorMessage("name_length")).toBe("Pick a player name of 1 to 24 characters");
    expect(authErrorMessage("bad_email")).toBe("Enter a real email");
    expect(authErrorMessage("cooldown")).toBe(COOLDOWN_MESSAGE);
    expect(authErrorMessage("send_failed")).toBe("Could not send the link. Try again in a minute.");
    expect(authErrorMessage("missing_token")).toBe("That link is missing its token - request a new one");
    expect(authErrorMessage("link_expired")).toBe("Link expired or already used - request a new one");
  });
  it("covers every code in the table", () => {
    for (const code of Object.keys(AUTH_ERRORS)) expect(authErrorMessage(code)).not.toBeNull();
  });
  it("ignores unknown strings, including free text", () => {
    expect(authErrorMessage("hello")).toBeNull();
    expect(authErrorMessage("toString")).toBeNull();
    expect(authErrorMessage("")).toBeNull();
  });
  it("ignores arrays and undefined", () => {
    expect(authErrorMessage(["bad_email"])).toBeNull();
    expect(authErrorMessage(undefined)).toBeNull();
  });
});
