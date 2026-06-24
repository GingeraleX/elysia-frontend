/**
 * tenant-members.test.ts — the invite-row decoder.
 *
 * An invite row needs an id to be revocable; its state must be one the UI has
 * a label and a tone for, so an unknown state reads as the safest one
 * (expired — no revoke button, no promise the link still works).
 */
import { describe, expect, it } from "bun:test";
import { asTenantInvite } from "./tenant-members";

describe("asTenantInvite", () => {
  it("copies a well-formed invite", () => {
    expect(
      asTenantInvite({
        id: "i1",
        state: "active",
        createdAt: "2026-11-16T00:00:00.000Z",
        expiresAt: "2026-11-23T00:00:00.000Z",
        usedAt: null,
        revokedAt: null,
      }),
    ).toEqual({
      id: "i1",
      state: "active",
      createdAt: "2026-11-16T00:00:00.000Z",
      expiresAt: "2026-11-23T00:00:00.000Z",
      usedAt: null,
      revokedAt: null,
    });
  });

  it("drops a row with no id, and any non-record", () => {
    expect(asTenantInvite({ state: "active" })).toBeNull();
    expect(asTenantInvite({ id: "" })).toBeNull();
    expect(asTenantInvite(null)).toBeNull();
  });

  it("reads an unknown state as expired and non-string timestamps as null", () => {
    expect(asTenantInvite({ id: "i1", state: "banana", usedAt: 5, revokedAt: {} })).toEqual({
      id: "i1",
      state: "expired",
      createdAt: "",
      expiresAt: "",
      usedAt: null,
      revokedAt: null,
    });
  });

  it("decodes the Date objects Eden revives from the wire ISO strings", () => {
    // Eden's treaty parser turns the backend's ISO timestamps into Date objects
    // before the decoder sees them. str() rejects a Date, so the created and
    // expiry dates decoded to "" and the Access panel rendered "Invalid Date".
    expect(
      asTenantInvite({
        id: "i1",
        state: "active",
        createdAt: new Date("2026-11-16T19:45:23.335Z"),
        expiresAt: new Date("2026-11-23T19:45:23.317Z"),
        usedAt: null,
        revokedAt: null,
      }),
    ).toEqual({
      id: "i1",
      state: "active",
      createdAt: "2026-11-16T19:45:23.335Z",
      expiresAt: "2026-11-23T19:45:23.317Z",
      usedAt: null,
      revokedAt: null,
    });
  });

  it("keeps used and revoked timestamps Eden revives, rather than dropping them", () => {
    expect(
      asTenantInvite({
        id: "i1",
        state: "used",
        createdAt: new Date("2026-11-16T00:00:00.000Z"),
        expiresAt: new Date("2026-11-23T00:00:00.000Z"),
        usedAt: new Date("2026-11-17T00:00:00.000Z"),
        revokedAt: null,
      }),
    ).toEqual({
      id: "i1",
      state: "used",
      createdAt: "2026-11-16T00:00:00.000Z",
      expiresAt: "2026-11-23T00:00:00.000Z",
      usedAt: "2026-11-17T00:00:00.000Z",
      revokedAt: null,
    });
  });
});
