import { describe, expect, it } from "vitest";
import {
  CODE_STEP_TTL_SECONDS,
  CODE_TRIES,
  CODE_WINDOW_SECONDS,
  codeAttemptPlan,
  codeErrorFor,
  codeStepCookieOptions,
  decodeCodeStep,
  encodeCodeStep,
  parseEmailCode,
} from "../emailCode";
import { authErrorMessage } from "../authErrors";

describe("parseEmailCode", () => {
  it("accepts exactly six digits", () => {
    expect(parseEmailCode("123456")).toBe("123456");
    expect(parseEmailCode("000000")).toBe("000000");
  });
  it("trims and removes spaces", () => {
    expect(parseEmailCode("  123456 ")).toBe("123456");
    expect(parseEmailCode("123 456")).toBe("123456");
  });
  it("refuses anything else", () => {
    for (const bad of ["12345", "1234567", "12345a", "", "abcdef", "12-3456", "１２３４５６", "123456\n7"]) {
      expect(parseEmailCode(bad)).toBeNull();
    }
    expect(parseEmailCode(undefined)).toBeNull();
    expect(parseEmailCode(123456)).toBeNull();
    expect(parseEmailCode(["123456"])).toBeNull();
  });
});

describe("codeAttemptPlan", () => {
  it("limits per address and in total per email", () => {
    expect(codeAttemptPlan("  Ann@Example.com ", "1.2.3.4")).toEqual([
      { key: "code-ip:1.2.3.4", limit: 30, windowSeconds: 300 },
      { key: "code-total:ann@example.com", limit: CODE_TRIES, windowSeconds: CODE_WINDOW_SECONDS },
    ]);
  });
  it("allows at most 5 tries per 15 minutes per email", () => {
    expect(CODE_TRIES).toBe(5);
    expect(CODE_WINDOW_SECONDS).toBe(900);
  });
  it("uses keys of its own, apart from the link and password limits", () => {
    for (const step of codeAttemptPlan("a@b.co", "ip")) expect(step.key).toMatch(/^code-/);
  });
  it("folds email case into one counter", () => {
    expect(codeAttemptPlan("A@B.co", "ip")[1].key).toBe(codeAttemptPlan("a@b.CO", "ip")[1].key);
  });
});

describe("code step cookie", () => {
  it("is short-lived, httpOnly, lax, scoped to its page, secure outside development", () => {
    expect(CODE_STEP_TTL_SECONDS).toBe(600);
    expect(codeStepCookieOptions("login", true)).toEqual({ httpOnly: true, secure: true, sameSite: "lax", path: "/login", maxAge: 600 });
    expect(codeStepCookieOptions("join", false).secure).toBe(false);
    expect(codeStepCookieOptions("join", true).path).toBe("/join");
    expect(codeStepCookieOptions("login", true, 0).maxAge).toBe(0);
  });
  it("round-trips email and name", () => {
    const data = { email: "a+b@example.com", name: "Zoë & co" };
    expect(decodeCodeStep(encodeCodeStep(data))).toEqual(data);
  });
  it("treats missing, malformed or odd values as no step", () => {
    const longName = encodeURIComponent(JSON.stringify({ e: "a@b.co", n: "x".repeat(25) }));
    const noName = encodeURIComponent(JSON.stringify({ e: "a@b.co" }));
    const badEmail = encodeURIComponent(JSON.stringify({ e: "x", n: "" }));
    for (const bad of [undefined, "", "%7Bnope", "not json", encodeURIComponent("[]"), badEmail, longName, noName, "%E0%A4%A"]) {
      expect(decodeCodeStep(bad)).toBeNull();
    }
  });
  it("has a fixed message for an expired step", () => {
    expect(authErrorMessage("code_expired")).not.toBeNull();
  });
});

describe("codeErrorFor", () => {
  it("maps a rate limit to its own code", () => {
    expect(codeErrorFor({ status: 429 })).toBe("code_too_many");
  });
  it("maps rejected codes to bad_code", () => {
    for (const status of [400, 401, 403, 422]) expect(codeErrorFor({ status })).toBe("bad_code");
  });
  it("does not call a server or network failure a wrong code", () => {
    expect(codeErrorFor({ status: 500 })).toBe("sign_in_failed");
    expect(codeErrorFor({})).toBe("sign_in_failed");
    expect(codeErrorFor(null)).toBe("sign_in_failed");
  });
  it("every outcome has a fixed message", () => {
    for (const code of ["bad_code", "code_too_many", "sign_in_failed", "code_shape"]) {
      expect(authErrorMessage(code)).not.toBeNull();
    }
  });
});
