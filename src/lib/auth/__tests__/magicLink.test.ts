import { beforeEach, describe, expect, it } from "vitest";
import { COOLDOWN_MESSAGE, confirmRedirectUrl, isCooldownError } from "../magicLink";

describe("confirmRedirectUrl", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://example.test";
  });
  it("always carries next, including the default", () => {
    expect(confirmRedirectUrl("/play")).toBe("https://example.test/auth/confirm?next=%2Fplay");
  });
  it("encodes a room path", () => {
    expect(confirmRedirectUrl("/room/abc-123")).toBe(
      "https://example.test/auth/confirm?next=%2Froom%2Fabc-123",
    );
  });
  it("replaces an off-site value with the default", () => {
    expect(confirmRedirectUrl("//evil.com")).toBe("https://example.test/auth/confirm?next=%2Fplay");
  });
});

describe("isCooldownError", () => {
  it("matches the GoTrue cooldown message", () => {
    expect(isCooldownError("For security purposes, you can only request this after 42 seconds.")).toBe(true);
  });
  it("does not match other errors", () => {
    expect(isCooldownError("Error sending magic link email")).toBe(false);
    expect(isCooldownError("")).toBe(false);
  });
  it("exposes a cooldown message", () => {
    expect(COOLDOWN_MESSAGE).toContain("Check your inbox");
  });
});
