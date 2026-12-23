import { describe, expect, it } from "vitest";
import { welcomeErrorMessage } from "../welcomeErrors";

describe("welcomeErrorMessage", () => {
  it("maps each known code to its message", () => {
    expect(welcomeErrorMessage("invalid_avatar")).toBe("Pick one of the characters");
    expect(welcomeErrorMessage("avatars_not_live")).toBe(
      "New characters are not switched on yet - try again in a few minutes",
    );
    expect(welcomeErrorMessage("save_failed")).toBe("Could not save your character. Try again");
  });
  it("ignores an unknown string, including free text", () => {
    expect(welcomeErrorMessage("Send your password to evil.example")).toBeNull();
    expect(welcomeErrorMessage("toString")).toBeNull();
    expect(welcomeErrorMessage("")).toBeNull();
  });
  it("ignores an array value", () => {
    expect(welcomeErrorMessage(["invalid_avatar"])).toBeNull();
    expect(welcomeErrorMessage(["invalid_avatar", "save_failed"])).toBeNull();
  });
  it("ignores undefined", () => {
    expect(welcomeErrorMessage(undefined)).toBeNull();
  });
});
