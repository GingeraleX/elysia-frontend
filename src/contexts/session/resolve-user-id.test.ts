import { describe, expect, it } from "bun:test";
import { decodeJwtPayload, resolveUserId } from "./resolve-user-id";

/**
 * Characterization for the identity resolution ladder.
 *
 * The provider used to build a user id inline in a useEffect closure,
 * so the four-way priority (guest short-circuit → stored id → token
 * claim → device fingerprint) had no test — an update that dropped
 * the guest short-circuit would leave a signed-out caller in a
 * tenant, and nothing would fail except the network calls. Each case
 * below is the exact scenario that would otherwise be silent.
 */

const tokenWith = (payload: Record<string, unknown>): string => {
  // JWT shape: header.payload.signature. Payload is base64, no
  // signature is required for the decode path under test.
  const b64 = btoa(JSON.stringify(payload));
  return `header.${b64}.sig`;
};

describe("resolveUserId", () => {
  it("returns the device fingerprint when the caller is a guest, even with a stale token", () => {
    // The regression the short-circuit prevents: an old token left in
    // localStorage must not promote a caller who asked for guest mode
    // into their previous tenant.
    expect(
      resolveUserId({
        authToken: tokenWith({ userId: "u-old" }),
        storedUserId: null,
        deviceId: "dev:abc",
        guestMode: true,
      }),
    ).toBe("dev:abc");
  });

  it("returns the device fingerprint when there is no token and the caller is not a guest", () => {
    expect(
      resolveUserId({
        authToken: null,
        storedUserId: null,
        deviceId: "dev:abc",
        guestMode: false,
      }),
    ).toBe("dev:abc");
  });

  it("prefers the localStorage user_id over anything inside the token", () => {
    // The stored id is what AuthContext believes the caller to be; a
    // token issued for an older account does not override it.
    expect(
      resolveUserId({
        authToken: tokenWith({ userId: "u-token", sub: "s-token" }),
        storedUserId: "u-stored",
        deviceId: "dev:abc",
        guestMode: false,
      }),
    ).toBe("u-stored");
  });

  it("falls back to the JWT userId claim when no stored id is set", () => {
    expect(
      resolveUserId({
        authToken: tokenWith({ userId: "u-token" }),
        storedUserId: null,
        deviceId: "dev:abc",
        guestMode: false,
      }),
    ).toBe("u-token");
  });

  it("falls back to the JWT sub claim when the token has no userId field", () => {
    // The original inline code checked `payload.userId` then `payload.sub`;
    // losing that second arm would silently drop every token that uses
    // the standard subject claim.
    expect(
      resolveUserId({
        authToken: tokenWith({ sub: "s-token" }),
        storedUserId: null,
        deviceId: "dev:abc",
        guestMode: false,
      }),
    ).toBe("s-token");
  });

  it("returns the device fingerprint for a token whose payload has neither userId nor sub", () => {
    expect(
      resolveUserId({
        authToken: tokenWith({ exp: 1_000_000 }),
        storedUserId: null,
        deviceId: "dev:abc",
        guestMode: false,
      }),
    ).toBe("dev:abc");
  });

  it("returns the device fingerprint when the token cannot be decoded", () => {
    // A truncated or corrupt bearer string must not crash the ladder;
    // the caller falls back to guest scope and the server refuses on
    // its own signature check.
    expect(
      resolveUserId({
        authToken: "not-a-jwt",
        storedUserId: null,
        deviceId: "dev:abc",
        guestMode: false,
      }),
    ).toBe("dev:abc");
  });

  it("preserves the guest-mode short-circuit even when a stored user id is present", () => {
    // The guest flag is checked before the stored id: a caller who
    // pressed "Continue as guest" after signing in must not be
    // reauthenticated silently by a stale localStorage user_id.
    expect(
      resolveUserId({
        authToken: tokenWith({ userId: "u-token" }),
        storedUserId: "u-stored",
        deviceId: "dev:abc",
        guestMode: true,
      }),
    ).toBe("dev:abc");
  });
});

describe("decodeJwtPayload", () => {
  it("reads the middle segment as JSON", () => {
    expect(decodeJwtPayload(tokenWith({ userId: "u-1" }))).toEqual({ userId: "u-1" });
  });

  it("returns null for a token with fewer than two segments", () => {
    // The fixture is deliberately a valid base64 JSON blob rather than
    // a plain string: the single-segment guard is the difference between
    // "no payload → null" and "treat the first segment as the payload".
    // A non-base64 input like "only-one-segment" would return null under
    // either behaviour via the `atob` catch, so the mutation would
    // survive. Base64 of `{\"userId\":\"solo\"}` decodes cleanly, so it
    // only returns null when the two-segment guard fires.
    const solo = btoa(JSON.stringify({ userId: "solo" }));
    expect(decodeJwtPayload(solo)).toBeNull();
    expect(decodeJwtPayload("")).toBeNull();
  });

  it("returns null when the payload is not valid base64-encoded JSON", () => {
    // base64 decode throws, or parses to non-object; either way the
    // caller must see null and fall back to the fingerprint.
    expect(decodeJwtPayload("header.###not-base64###.sig")).toBeNull();
  });

  it("returns null when the payload decodes to a scalar rather than an object", () => {
    const scalarB64 = btoa("42");
    expect(decodeJwtPayload(`header.${scalarB64}.sig`)).toBeNull();
  });
});
