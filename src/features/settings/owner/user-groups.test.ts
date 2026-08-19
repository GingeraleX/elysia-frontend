/**
 * user-groups.test.ts — accounts nest under whoever approved them.
 *
 * The grouping is the owner's "users inside their admins" request, and the
 * failure worth catching is an account landing in the wrong group: a pending
 * account shown under an admin who never approved it, or an auto-approved OWNER
 * counted as unassigned. `approvedBy` is the only input, so each kind is pinned
 * here against the three values the backend actually writes.
 */

import { describe, expect, it } from "bun:test";
import type { AdminUser } from "@/lib/api/admin-users";
import { groupUsers } from "./user-groups";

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

describe("groupUsers", () => {
  it("puts an account under the admin whose email approved it", () => {
    const admin = account({ id: "a1", email: "admin@example.com", role: "ADMIN" });
    const member = account({
      id: "m1",
      email: "member@example.com",
      approvedBy: "admin@example.com",
    });
    const groups = groupUsers([member, admin]);
    const adminGroup = groups.find((g) => g.kind === "admin");
    expect(adminGroup?.adminEmail).toBe("admin@example.com");
    expect(adminGroup?.admin?.id).toBe("a1");
    expect(adminGroup?.members.map((m) => m.id)).toEqual(["m1"]);
  });

  it("matches the approver case-insensitively and resolves their row", () => {
    const admin = account({ id: "a1", email: "Admin@Example.com", role: "OWNER" });
    const member = account({ id: "m1", approvedBy: "admin@example.com" });
    const groups = groupUsers([member, admin]);
    const adminGroup = groups.find((g) => g.kind === "admin");
    expect(adminGroup?.admin?.id).toBe("a1");
    expect(adminGroup?.members).toHaveLength(1);
  });

  it("keeps an auto-approved owner in the allowlist group, not under an admin", () => {
    const owner = account({ id: "o1", role: "OWNER", approvedBy: "allowlist" });
    const groups = groupUsers([owner]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.kind).toBe("allowlist");
    expect(groups[0]?.admin).toBeNull();
    expect(groups[0]?.members.map((m) => m.id)).toEqual(["o1"]);
  });

  it("reads a missing or blank approver as unassigned", () => {
    const pending = account({ id: "p1", status: "PENDING", approvedBy: null });
    const legacy = account({ id: "l1", approvedBy: "" });
    const groups = groupUsers([pending, legacy]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.kind).toBe("unassigned");
    expect(groups[0]?.members).toHaveLength(2);
  });

  it("does not invent an admin row when the approver is not in the list", () => {
    const member = account({ id: "m1", approvedBy: "gone@example.com" });
    const groups = groupUsers([member]);
    expect(groups[0]?.kind).toBe("admin");
    expect(groups[0]?.admin).toBeNull();
    expect(groups[0]?.adminEmail).toBe("gone@example.com");
  });

  it("orders admin groups first, then allowlist, then unassigned", () => {
    const users = [
      account({ id: "u", approvedBy: null }),
      account({ id: "o", role: "OWNER", approvedBy: "allowlist" }),
      account({ id: "m", approvedBy: "zadmin@example.com" }),
      account({ id: "n", approvedBy: "aadmin@example.com" }),
    ];
    const groups = groupUsers(users);
    expect(groups.map((g) => g.kind)).toEqual(["admin", "admin", "allowlist", "unassigned"]);
    expect(groups[0]?.adminEmail).toBe("aadmin@example.com");
    expect(groups[1]?.adminEmail).toBe("zadmin@example.com");
  });

  it("sorts members alphabetically and loses no account", () => {
    const users = [
      account({ id: "z", email: "z@example.com", approvedBy: "admin@example.com" }),
      account({ id: "a", email: "a@example.com", approvedBy: "admin@example.com" }),
      account({ id: "o", role: "OWNER", approvedBy: "allowlist" }),
    ];
    const groups = groupUsers(users);
    const adminGroup = groups.find((g) => g.kind === "admin");
    expect(adminGroup?.members.map((m) => m.id)).toEqual(["a", "z"]);
    const total = groups.reduce((n, g) => n + g.members.length, 0);
    expect(total).toBe(users.length);
  });

  it("returns no groups for an empty list", () => {
    expect(groupUsers([])).toEqual([]);
  });
});
