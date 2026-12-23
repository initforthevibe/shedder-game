import { describe, expect, test } from "vitest";
import { userIdFromClaims } from "../claimsUser";

describe("userIdFromClaims", () => {
  test("a verified signed-in session gives the player id", () => {
    expect(userIdFromClaims({ data: { claims: { sub: "p1", role: "authenticated" } } })).toEqual({ id: "p1" });
  });
  test("signed out, anon key, errors and malformed claims give null", () => {
    expect(userIdFromClaims(null)).toBeNull();
    expect(userIdFromClaims({ data: null })).toBeNull();
    expect(userIdFromClaims({ data: null, error: new Error("x") })).toBeNull();
    expect(userIdFromClaims({ data: { claims: { sub: "p1", role: "authenticated" } }, error: new Error("x") })).toBeNull();
    expect(userIdFromClaims({ data: { claims: { role: "anon" } } })).toBeNull();
    expect(userIdFromClaims({ data: { claims: { sub: "p1", role: "anon" } } })).toBeNull();
    expect(userIdFromClaims({ data: { claims: { sub: "", role: "authenticated" } } })).toBeNull();
    expect(userIdFromClaims({ data: { claims: { sub: 5, role: "authenticated" } } })).toBeNull();
    expect(userIdFromClaims({ data: { claims: null } })).toBeNull();
  });
});
