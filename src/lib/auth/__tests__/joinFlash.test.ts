import { describe, expect, it } from "vitest";
import {
  JOIN_FLASH_COOKIE,
  JOIN_FLASH_TTL_SECONDS,
  JOIN_NAME_MAX,
  decodeJoinFlash,
  encodeJoinFlash,
  joinFlashCookieOptions,
} from "../joinFlash";

describe("join flash cookie", () => {
  it("round-trips an email and a name, including odd characters", () => {
    const data = { email: "pascal+test@example.com", name: 'Zoë & "Co"' };
    expect(decodeJoinFlash(encodeJoinFlash(data))).toEqual(data);
  });

  it("keeps a typo email, so a bad-email error can refill the form", () => {
    expect(decodeJoinFlash(encodeJoinFlash({ email: "not-an-email", name: "" }))).toEqual({
      email: "not-an-email",
      name: "",
    });
  });

  it("cuts oversized values to their limits instead of producing an unreadable cookie", () => {
    const out = decodeJoinFlash(encodeJoinFlash({ email: `${"a".repeat(400)}@x.nl`, name: "n".repeat(100) }));
    expect(out?.name).toHaveLength(JOIN_NAME_MAX);
    expect(out?.email).toHaveLength(254);
  });

  it("never throws and returns null for missing or malformed values", () => {
    const bad: unknown[] = [
      undefined,
      null,
      42,
      "",
      "%",
      "%E0%A4%A",
      "not json",
      encodeURIComponent("null"),
      encodeURIComponent("[]"),
      encodeURIComponent(JSON.stringify({ e: 1, n: "x" })),
      encodeURIComponent(JSON.stringify({ e: "a@b.nl" })),
      encodeURIComponent(JSON.stringify({ e: "a@b.nl", n: "x".repeat(JOIN_NAME_MAX + 1) })),
      "x".repeat(800),
    ];
    for (const value of bad) expect(decodeJoinFlash(value), String(value)).toBeNull();
  });

  it("is a 10 minute httpOnly lax cookie scoped to /join, secure in production", () => {
    expect(JOIN_FLASH_COOKIE).toBe("join_flash");
    expect(joinFlashCookieOptions(true)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/join",
      maxAge: JOIN_FLASH_TTL_SECONDS,
    });
    expect(JOIN_FLASH_TTL_SECONDS).toBe(600);
    expect(joinFlashCookieOptions(false).secure).toBe(false);
  });

  it("clears with maxAge 0 on the same path (expiry)", () => {
    const clear = joinFlashCookieOptions(true, 0);
    expect(clear.maxAge).toBe(0);
    expect(clear.path).toBe("/join");
  });
});
