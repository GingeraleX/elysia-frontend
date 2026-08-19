/**
 * admin-users.test.ts — the account-row decoder behind the owner's Users page.
 *
 * `id` and `email` are the only fields the table cannot do without, so a row
 * missing either is dropped rather than shown blank; every other field falls back
 * by kind. These cases lock that, so a renamed column fails here instead of
 * rendering an empty cell.
 */
import { describe, expect, it } from "bun:test";
import { asAdminUser, asAdminUsers } from "./admin-users";

const row = (overrides: Record<string, unknown> = {}) => ({
  id: "u1",
  email: "user@example.com",
  name: "A User",
  tenantId: "tenant-1",
  role: "ADMIN",
  createdAt: "2026-01-01T00:00:00.000Z",
  status: "APPROVED",
  approvedAt: "2026-01-02T00:00:00.000Z",
  approvedBy: "owner@example.com",
  locked: true,
  ...overrides,
});

describe("asAdminUser", () => {
  it("copies a well-formed row", () => {
    expect(asAdminUser(row())).toEqual({
      id: "u1",
      email: "user@example.com",
      name: "A User",
      tenantId: "tenant-1",
      role: "ADMIN",
      createdAt: "2026-01-01T00:00:00.000Z",
      status: "APPROVED",
      approvedAt: "2026-01-02T00:00:00.000Z",
      approvedBy: "owner@example.com",
      locked: true,
    });
  });

  it("drops a row missing id or email, and any non-record", () => {
    expect(asAdminUser(row({ id: "" }))).toBeNull();
    expect(asAdminUser(row({ email: undefined }))).toBeNull();
    expect(asAdminUser(null)).toBeNull();
    expect(asAdminUser("u1")).toBeNull();
    expect(asAdminUser(5)).toBeNull();
  });

  it("falls back per field when a column is renamed or the wrong kind", () => {
    const decoded = asAdminUser({
      id: "u1",
      email: "user@example.com",
      name: 42,
      tenantId: 42,
      role: 42,
      createdAt: 42,
      status: 42,
      approvedAt: 42,
      approvedBy: 42,
      locked: "yes",
    });
    expect(decoded).toEqual({
      id: "u1",
      email: "user@example.com",
      name: null,
      tenantId: null,
      role: "",
      createdAt: "",
      status: undefined,
      approvedAt: null,
      approvedBy: null,
      locked: undefined,
    });
  });

  it("keeps a minimal row, defaulting the optional columns", () => {
    expect(asAdminUser({ id: "u1", email: "e@x.com" })).toEqual({
      id: "u1",
      email: "e@x.com",
      name: null,
      tenantId: null,
      role: "",
      createdAt: "",
      status: undefined,
      approvedAt: null,
      approvedBy: null,
      locked: undefined,
    });
  });
});

describe("asAdminUsers", () => {
  it("keeps the valid rows and drops the rest", () => {
    const users = asAdminUsers([row(), row({ id: "" }), null, row({ id: "u2", email: "b@x.com" })]);
    expect(users.map((u) => u.id)).toEqual(["u1", "u2"]);
  });

  it("is empty for a non-array", () => {
    expect(asAdminUsers(null)).toEqual([]);
    expect(asAdminUsers({})).toEqual([]);
    expect(asAdminUsers([])).toEqual([]);
  });
});
