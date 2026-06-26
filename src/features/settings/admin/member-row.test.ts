/**
 * member-row.test.ts — the Access panel's member controls, decision by decision.
 *
 * The backend refuses every write that is not a simple USER of the acting
 * admin's own tenant; the panel must never offer a control that would be
 * refused. These cases pin the mirror of that guard: who is manageable, who
 * gets approve/reject, and why an approved member is never offered a reject
 * (that is a lockout, not a signup decision).
 */
import { describe, expect, it } from "bun:test";
import type { TenantUser } from "@/lib/api/collection-access";
import { memberRowState, statusOf } from "./member-row";

const member = (overrides: Partial<TenantUser> = {}): TenantUser => ({
  id: "u1",
  email: "u1@example.test",
  name: null,
  role: "USER",
  status: "APPROVED",
  ...overrides,
});

describe("statusOf", () => {
  it("reads a missing status as APPROVED — pre-gate accounts can sign in", () => {
    expect(statusOf(member({ status: "" }))).toBe("APPROVED");
    expect(statusOf(member({ status: "pending" }))).toBe("PENDING");
  });
});

describe("memberRowState", () => {
  it("offers approve and reject on a pending member, and removal", () => {
    const row = memberRowState(member({ status: "PENDING" }), "admin");
    expect(row.manageable).toBe(true);
    expect(row.canApprove).toBe(true);
    expect(row.canReject).toBe(true);
    expect(row.canRemove).toBe(true);
  });

  it("offers re-approval on a rejected member, but no second rejection", () => {
    const row = memberRowState(member({ status: "REJECTED" }), "admin");
    expect(row.canApprove).toBe(true);
    expect(row.canReject).toBe(false);
  });

  it("offers an approved member removal only — no approval churn, no lockout", () => {
    const row = memberRowState(member(), "admin");
    expect(row.canApprove).toBe(false);
    expect(row.canReject).toBe(false);
    expect(row.canRemove).toBe(true);
  });

  it("🔒 leaves peer admins, owners, the allowlist and oneself read-only", () => {
    for (const u of [
      member({ role: "ADMIN" }),
      member({ role: "OWNER" }),
      member({ locked: true }),
      member({ id: "admin" }),
    ]) {
      const row = memberRowState(u, "admin");
      expect(row.manageable).toBe(false);
      expect(row.canApprove).toBe(false);
      expect(row.canReject).toBe(false);
      expect(row.canRemove).toBe(false);
    }
  });

  it("marks the signed-in admin's own row", () => {
    expect(memberRowState(member({ id: "admin" }), "admin").isSelf).toBe(true);
    expect(memberRowState(member(), "admin").isSelf).toBe(false);
  });
});
