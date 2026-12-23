import { describe, expect, test } from "vitest";
import { createAccountHref, signInHref } from "../navLinks";

describe("nav sign-in and create-account links (DEV-598)", () => {
  test("the homepage returns to the homepage, not to /play", () => {
    expect(signInHref("/")).toBe("/login?next=%2F");
    expect(createAccountHref("/")).toBe("/join?next=%2F");
  });
  test("another page returns to that page", () => {
    expect(signInHref("/rules")).toBe("/login?next=%2Frules");
    expect(signInHref("/leagues/browse")).toBe("/login?next=%2Fleagues%2Fbrowse");
  });
  test("a missing path behaves like the homepage", () => {
    expect(signInHref(null)).toBe("/login?next=%2F");
    expect(signInHref(undefined)).toBe("/login?next=%2F");
  });
  test("auth and onboarding routes never become the return path (no loop)", () => {
    expect(signInHref("/login")).toBe("/login");
    expect(signInHref("/join")).toBe("/login");
    expect(createAccountHref("/welcome")).toBe("/join");
  });
  test("the default destination adds nothing, and unsafe paths are dropped", () => {
    expect(signInHref("/play")).toBe("/login");
    expect(signInHref("//evil.example")).toBe("/login");
    expect(signInHref("/a\\b")).toBe("/login");
  });
});
