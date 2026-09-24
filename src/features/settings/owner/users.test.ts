/**
 * users.test.ts — what an owner may do to one account row.
 *
 * The rule that matters most is the one that protects the owner from themselves:
 * a row that is locked or that is the owner's own account has no approve button,
 * no reject button and no role select. Each of those was a separate inline
 * condition, and each could be dropped without anything failing loudly.
 */

import { describe, expect, it } from "bun:test";
import type { AdminUser } from "@/lib/api/admin-users";
import { ASSIGNABLE_ROLES, readRole, userRow } from "./users";

const account = (overrides: Partial<AdminUser> = {}): AdminUser => ({
  id: "u1",
  email: "user@example.com",
  name: "A User",
  tenantId: "tenant-1",
  role: "USER",
  createdAt: "2026-01-01T00:00:00.000Z",
  status: "APPROVED",
  ...overrides,
});

describe("userRow: the owner's own account", () => {
  it("is read-only even while awaiting approval", () => {
    // Otherwise a pending owner approves themselves: the button exists on the
    // row, and the only thing stopping it was `!isSelf`.
    const row = userRow(account({ id: "me", status: "PENDING" }), "me");
    expect(row.isSelf).toBe(true);
    expect(row.readOnly).toBe(true);
    expect(row.canApprove).toBe(false);
    expect(row.canReject).toBe(false);
  });

  it("is not confused with another account that has the same status", () => {
    const row = userRow(account({ id: "u2", status: "PENDING" }), "me");
    expect(row.isSelf).toBe(false);
    expect(row.canApprove).toBe(true);
  });
});

describe("userRow: the super-admin allowlist", () => {
  it("cannot be acted on, whatever its status says", () => {
    const row = userRow(account({ locked: true, status: "PENDING" }), "me");
    expect(row.readOnly).toBe(true);
    expect(row.canApprove).toBe(false);
    expect(row.canReject).toBe(false);
  });

  it("treats a missing locked flag as unlocked", () => {
    expect(userRow(account(), "me").readOnly).toBe(false);
  });
});

describe("userRow: the approval gate", () => {
  it("offers approve and reject together while an account is waiting", () => {
    const row = userRow(account({ status: "PENDING" }), "me");
    expect(row.canApprove).toBe(true);
    expect(row.canReject).toBe(true);
  });

  it("offers approve for a rejected account, because a rejection is reversible", () => {
    const row = userRow(account({ status: "REJECTED" }), "me");
    expect(row.canApprove).toBe(true);
    // Rejecting an already-rejected account would only churn the audit log.
    expect(row.canReject).toBe(false);
  });

  it("offers neither for an approved account", () => {
    const row = userRow(account(), "me");
    expect(row.canApprove).toBe(false);
    expect(row.canReject).toBe(false);
  });

  it("reads a row with no status column as approved, so it is not re-approved", () => {
    // Accounts that predate the gate would otherwise show an approve button
    // that changes nothing.
    const row = userRow(account({ status: undefined }), "me");
    expect(row.canApprove).toBe(false);
    expect(row.canReject).toBe(false);
  });

  it("normalises a lowercase status before deciding", () => {
    expect(userRow(account({ status: "pending" }), "me").canReject).toBe(true);
  });
});

describe("userRow: the inspect jump", () => {
  it("offers the jump for another account that belongs to a tenant", () => {
    expect(userRow(account({ id: "u2" }), "me").canInspect).toBe(true);
  });

  it("withholds it from the owner's own row — that is just the Configuration page", () => {
    expect(userRow(account({ id: "me" }), "me").canInspect).toBe(false);
  });

  it("withholds it from an account with no tenant to inspect", () => {
    expect(userRow(account({ id: "u2", tenantId: null }), "me").canInspect).toBe(false);
  });

  it("still offers it for a locked super-admin: their role is immutable, their tenant is not", () => {
    // canInspect is independent of readOnly, so the row jump matches the
    // selector, which lists every tenancy including a super-admin's.
    const row = userRow(account({ id: "u2", locked: true }), "me");
    expect(row.readOnly).toBe(true);
    expect(row.canInspect).toBe(true);
  });
});

describe("readRole", () => {
  it("accepts the two roles the select offers", () => {
    expect(readRole("USER")).toBe("USER");
    expect(readRole("ADMIN")).toBe("ADMIN");
  });

  it("refuses to promote to OWNER through this page", () => {
    // OWNER belongs to the OWNER_EMAILS allowlist and the backend rejects the
    // assignment; a select that sent it would be a control that always fails.
    expect(ASSIGNABLE_ROLES).not.toContain("OWNER");
    expect(readRole("OWNER")).toBe("USER");
  });

  it("falls back to the least-privileged role for anything unparseable", () => {
    expect(readRole("")).toBe("USER");
    expect(readRole("admin")).toBe("USER");
    expect(readRole("superuser")).toBe("USER");
  });
});
