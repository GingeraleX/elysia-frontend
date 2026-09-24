import { describe, expect, it } from "bun:test";
import { decideRestoredSession, type SessionIdentity } from "./session-restoration";

/**
 * Characterization for the restored-session ladder.
 *
 * The provider used to read localStorage and set the user, with no server
 * involved at all, so the only way a dead session was ever discovered was the
 * first tenant-scoped read being refused — inside a workspace that already
 * looked signed in. Each case below is one of the three answers the server
 * can now give, and the third one (unreachable) is the one that must never
 * throw a session away.
 */

const IDENTITY: SessionIdentity = {
  id: "user-fresh",
  email: "member@example.com",
  role: "MEMBER",
  tenantId: "tenant-a",
};

describe("decideRestoredSession", () => {
  it("adopts the identity the server reported", () => {
    // The server is the authority: the account row, not the cache. This is
    // what makes the two user ids in the log converge on one.
    const decision = decideRestoredSession({ kind: "valid", user: IDENTITY });
    expect(decision.kind).toBe("adopt");
    if (decision.kind !== "adopt") throw new Error("expected an adopt decision");
    expect(decision.user).toEqual(IDENTITY);
  });

  it("adopts the server's role rather than the cached one", () => {
    // The cached session may name a role the account no longer has; the
    // decision carries the server's role, not the cache's.
    const decision = decideRestoredSession({
      kind: "valid",
      user: { ...IDENTITY, role: "OWNER" },
    });
    if (decision.kind !== "adopt") throw new Error("expected an adopt decision");
    expect(decision.user.role).toBe("OWNER");
  });

  it("discards a session the server refused", () => {
    // 401 means the token is expired, revoked or unapproved: the session is
    // not real and must not be restored.
    expect(decideRestoredSession({ kind: "invalid" })).toEqual({ kind: "discard" });
  });

  it("keeps the cached session when the server could not be reached", () => {
    // A backend outage is not a refusal. Deleting the session here would
    // sign every user out whenever the API is restarted.
    expect(decideRestoredSession({ kind: "unreachable" })).toEqual({ kind: "keep" });
  });

  it("never turns an unreachable server into a discard", () => {
    // The failure that would be hardest to notice: an outage that reads as a
    // signed-out user. The two answers must stay distinct.
    const decision = decideRestoredSession({ kind: "unreachable" });
    expect(decision.kind).not.toBe("discard");
  });
});
