import { describe, expect, it } from "vitest";
import { identityFor, privacySignalOn, signupMonth } from "../identity";

const ID = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";

describe("identityFor", () => {
  it("names a signed-in player by account id and sign-up month only", () => {
    const got = identityFor({ id: ID, created_at: "2026-11-03T10:00:00Z" }, {});
    expect(got).toEqual({ id: ID, props: { signup_month: "2026-11" } });
  });

  it("never carries an email or name, whatever the user object holds", () => {
    const user = { id: ID, created_at: "2026-01-02T00:00:00Z", email: "a@b.nl", user_metadata: { name: "Pascal" } };
    expect(JSON.stringify(identityFor(user, {}))).not.toMatch(/@|Pascal/);
  });

  it("is null for nobody, a bad id, or a browser that asked not to be tracked", () => {
    expect(identityFor(null, {})).toBeNull();
    expect(identityFor({ id: "not-a-uuid" }, {})).toBeNull();
    expect(identityFor({ id: ID }, { doNotTrack: "1" })).toBeNull();
    expect(identityFor({ id: ID }, { globalPrivacyControl: true })).toBeNull();
  });

  it("falls back to unknown when the creation time is missing", () => {
    expect(identityFor({ id: ID }, {})?.props.signup_month).toBe("unknown");
  });
});

describe("privacySignalOn", () => {
  it("reads DNT and GPC", () => {
    expect(privacySignalOn({ doNotTrack: "1" })).toBe(true);
    expect(privacySignalOn({ doNotTrack: "yes" })).toBe(true);
    expect(privacySignalOn({ doNotTrack: "0" })).toBe(false);
    expect(privacySignalOn({ doNotTrack: null })).toBe(false);
    expect(privacySignalOn({ globalPrivacyControl: true })).toBe(true);
    expect(privacySignalOn({})).toBe(false);
  });
});

describe("signupMonth", () => {
  it("is YYYY-MM or null", () => {
    expect(signupMonth("2026-11-24T23:59:00Z")).toBe("2026-11");
    expect(signupMonth("nope")).toBeNull();
    expect(signupMonth(undefined)).toBeNull();
  });
});
