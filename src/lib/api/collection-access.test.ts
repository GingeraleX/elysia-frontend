/**
 * collection-access.test.ts — the decoders behind the admin access matrix.
 *
 * A member needs an id and email to be a column; a collection needs a name to be
 * a row. `display_name` falls back to the canonical name, and the allow-list keeps
 * only strings, so a renamed or mistyped field cannot blank the matrix or smuggle
 * a non-id into a grant.
 */
import { describe, expect, it } from "bun:test";
import { asCollectionAccess, asTenantUser } from "./collection-access";

describe("asTenantUser", () => {
  it("copies a well-formed member", () => {
    expect(
      asTenantUser({
        id: "u1",
        email: "a@x.com",
        name: "A",
        role: "USER",
        status: "PENDING",
        locked: true,
      }),
    ).toEqual({
      id: "u1",
      email: "a@x.com",
      name: "A",
      role: "USER",
      status: "PENDING",
      locked: true,
    });
  });

  it("drops a member missing id or email, and any non-record", () => {
    expect(asTenantUser({ id: "", email: "a@x.com" })).toBeNull();
    expect(asTenantUser({ id: "u1" })).toBeNull();
    expect(asTenantUser(null)).toBeNull();
  });

  it("defaults name to null, role to empty, status to APPROVED and locked to undefined", () => {
    // A missing status reads APPROVED: accounts created before the approval
    // gate can sign in, and showing them as pending would be a lie.
    expect(asTenantUser({ id: "u1", email: "a@x.com", name: 5, role: 5, locked: "x" })).toEqual({
      id: "u1",
      email: "a@x.com",
      name: null,
      role: "",
      status: "APPROVED",
      locked: undefined,
    });
  });
});

describe("asCollectionAccess", () => {
  it("copies a well-formed collection", () => {
    expect(
      asCollectionAccess({
        name: "docs",
        display_name: "Documents",
        record_count: 12,
        status: "ready",
        restricted: true,
        allowedUserIds: ["u1", "u2"],
      }),
    ).toEqual({
      name: "docs",
      display_name: "Documents",
      record_count: 12,
      status: "ready",
      restricted: true,
      allowedUserIds: ["u1", "u2"],
    });
  });

  it("drops a collection with no name, and any non-record", () => {
    expect(asCollectionAccess({ name: "" })).toBeNull();
    expect(asCollectionAccess({})).toBeNull();
    expect(asCollectionAccess(null)).toBeNull();
  });

  it("falls the display name back to the canonical name and defaults the rest", () => {
    expect(asCollectionAccess({ name: "docs" })).toEqual({
      name: "docs",
      display_name: "docs",
      record_count: 0,
      status: "",
      restricted: false,
      allowedUserIds: [],
    });
  });

  it("keeps only string ids in the allow-list", () => {
    const decoded = asCollectionAccess({ name: "docs", allowedUserIds: ["u1", 5, null, "u2"] });
    expect(decoded?.allowedUserIds).toEqual(["u1", "u2"]);
  });
});
