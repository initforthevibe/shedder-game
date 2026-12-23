import { describe, expect, it } from "vitest";
import { passkeyLabel } from "../passkeys";

describe("passkeyLabel", () => {
  it("uses the name, else the date it was added", () => {
    expect(passkeyLabel({ friendly_name: " iPhone ", created_at: "2026-11-16T10:00:00Z" })).toBe("iPhone");
    expect(passkeyLabel({ created_at: "2026-11-16T10:00:00Z" })).toBe("Passkey added 16 Nov 2026");
    expect(passkeyLabel({ created_at: "nonsense" })).toBe("Passkey");
    // Supabase's default name gets the date, so two passkeys can be told apart.
    expect(passkeyLabel({ friendly_name: "Passkey", created_at: "2026-11-16T10:00:00Z" })).toBe("Passkey added 16 Nov 2026");
  });
});
