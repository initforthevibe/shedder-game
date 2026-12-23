import { describe, expect, it } from "vitest";
import { ACCOUNT_ERRORS, accountErrorMessage } from "../accountErrors";

describe("accountErrorMessage", () => {
  it("maps each known code to its message", () => {
    expect(accountErrorMessage("name_length")).toBe("Name must be 1-24 characters");
    expect(accountErrorMessage("invalid_avatar")).toBe("Invalid avatar choice");
    expect(accountErrorMessage("avatars_not_live")).toBe(
      "New avatars are not switched on yet - try again in a few minutes",
    );
    expect(accountErrorMessage("save_failed")).toBe("Could not save. Try again in a minute.");
  });
  it("covers every code in the table", () => {
    for (const code of Object.keys(ACCOUNT_ERRORS)) expect(accountErrorMessage(code)).not.toBeNull();
  });
  it("ignores unknown strings, including free text", () => {
    expect(accountErrorMessage("hello")).toBeNull();
    expect(accountErrorMessage("toString")).toBeNull();
    expect(accountErrorMessage("")).toBeNull();
  });
  it("ignores arrays and undefined", () => {
    expect(accountErrorMessage(["save_failed"])).toBeNull();
    expect(accountErrorMessage(undefined)).toBeNull();
  });
});
