/**
 * guest-session.test.ts — what the "as a guest" button does with the answer.
 */
import { describe, expect, it } from "bun:test";
import { decideGuestSession } from "./guest-session";
import type { SessionUser } from "@/lib/auth";

const user: SessionUser = {
  id: "demo-guest-account",
  email: "demo-guest@enviria.demo",
  role: "USER",
  tenantId: "tenant-demo",
};

describe("the guest session", () => {
  it("adopts the session the server issued", () => {
    const decision = decideGuestSession({ access_token: "token-123", user });
    expect(decision).toEqual({ kind: "account", token: "token-123", user });
  });

  it("keeps the token-less guest scope when the deployment has no demo account", () => {
    expect(decideGuestSession(null)).toEqual({ kind: "guest" });
    expect(decideGuestSession(undefined)).toEqual({ kind: "guest" });
    expect(decideGuestSession({})).toEqual({ kind: "guest" });
  });

  it("refuses a token it cannot name", () => {
    expect(decideGuestSession({ access_token: "token-123" })).toEqual({ kind: "guest" });
    expect(decideGuestSession({ access_token: "   ", user })).toEqual({ kind: "guest" });
  });
});
