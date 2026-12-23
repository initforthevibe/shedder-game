import { beforeEach, describe, expect, it, vi } from "vitest";

const credit = vi.fn();
vi.mock("@/lib/invites/referralServer", () => ({ creditReferralFromCookie: (id: string) => credit(id) }));

import { signedInDestination } from "../signedInDestination";

function client(profile: { onboarded_at: string | null } | null, error: unknown = null) {
  return {
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: profile, error }) }) }) }),
  } as never;
}

beforeEach(() => credit.mockReset());

describe("signedInDestination credits a referral only for a new account (DEV-589)", () => {
  it("a player who has not finished welcome is credited once, and still goes to /welcome with next", async () => {
    const path = await signedInDestination(client({ onboarded_at: null }), "u1", "/room/abc", "test");
    expect(credit).toHaveBeenCalledWith("u1");
    expect(path).toBe("/welcome?next=%2Froom%2Fabc");
  });
  it("resolves the id from the session when none is passed", async () => {
    await signedInDestination(client({ onboarded_at: null }), undefined, "/room/abc", "test");
    expect(credit).toHaveBeenCalledWith("u1");
  });
  it("an existing, onboarded player opening a ref link is not credited", async () => {
    const path = await signedInDestination(client({ onboarded_at: "2026-11-01T00:00:00Z" }), "u1", "/room/abc", "test");
    expect(credit).not.toHaveBeenCalled();
    expect(path).toBe("/room/abc");
  });
  it("a failed profile read credits nobody", async () => {
    await signedInDestination(client(null, { code: "x", message: "boom" }), "u1", "/room/abc", "test");
    expect(credit).not.toHaveBeenCalled();
  });
});
