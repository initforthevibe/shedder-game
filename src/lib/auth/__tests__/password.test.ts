import { describe, expect, it } from "vitest";
import { PASSWORD_MAX, PASSWORD_MIN, isEmailNotConfirmed, isInvalidCredentials, isWeakPassword, passwordProblem } from "../password";

describe("passwordProblem", () => {
  it("needs at least PASSWORD_MIN characters", () => {
    expect(passwordProblem("x".repeat(PASSWORD_MIN - 1))).toBe("password_short");
    expect(passwordProblem("x".repeat(PASSWORD_MIN))).toBeNull();
    expect(passwordProblem(undefined)).toBe("password_short");
    expect(passwordProblem(12345678)).toBe("password_short");
  });
  it("counts bytes for the upper limit (bcrypt reads 72 bytes)", () => {
    expect(passwordProblem("x".repeat(PASSWORD_MAX))).toBeNull();
    expect(passwordProblem("x".repeat(PASSWORD_MAX + 1))).toBe("password_long");
    expect(passwordProblem("é".repeat(37))).toBe("password_long"); // 74 bytes
  });
});

describe("GoTrue messages", () => {
  it("recognises the ones the actions map to fixed messages", () => {
    expect(isInvalidCredentials("Invalid login credentials")).toBe(true);
    expect(isEmailNotConfirmed("Email not confirmed")).toBe(true);
    expect(isWeakPassword("Password should be at least 8 characters.")).toBe(true);
    expect(isWeakPassword("New password should be different from the old password.")).toBe(true);
    expect(isInvalidCredentials("Email not confirmed")).toBe(false);
  });
});
