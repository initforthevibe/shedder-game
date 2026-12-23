import { describe, expect, it } from "vitest";
import { clientAddress } from "../clientAddress";

describe("clientAddress", () => {
  it("takes the first forwarded address, else x-real-ip, and only address-shaped values", () => {
    expect(clientAddress(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientAddress(new Headers({ "x-real-ip": "2001:db8::1" }))).toBe("2001:db8::1");
    expect(clientAddress(new Headers({ "x-forwarded-for": "evil<script>" , "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientAddress(new Headers())).toBeNull();
  });
});
