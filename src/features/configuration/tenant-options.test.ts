/**
 * tenant-options.test.ts — how the account list becomes the tenancy picker.
 *
 * The config API is user-scoped, so a tenancy is addressed by one representative
 * account's id rather than its raw tenantId. Three properties carry the weight:
 * the representative is the highest-ranking account (OWNER, then ADMIN, then a
 * member), the caller's own tenant is never offered twice, and an account with
 * no tenant cannot become an option. None of them is visible in a type.
 */

import { describe, expect, it } from "bun:test";
import type { AdminUser } from "@/lib/api/admin-users";
import { tenantOptions } from "./tenant-options";

const account = (overrides: Partial<AdminUser> = {}): AdminUser => ({
  id: "u1",
  email: "user@example.com",
  name: null,
  tenantId: "tenant-1",
  role: "USER",
  createdAt: "2026-01-01T00:00:00.000Z",
  status: "APPROVED",
  ...overrides,
});

describe("tenantOptions: one option per tenancy", () => {
  it("collapses every account in a tenant into a single option", () => {
    const options = tenantOptions([
      account({ id: "a", tenantId: "t1" }),
      account({ id: "b", tenantId: "t1" }),
      account({ id: "c", tenantId: "t2" }),
    ]);
    expect(options).toHaveLength(2);
    expect(options.map((o) => o.tenantId).sort()).toEqual(["t1", "t2"]);
  });

  it("skips accounts with no tenant", () => {
    expect(tenantOptions([account({ tenantId: null })])).toEqual([]);
  });

  it("returns nothing for an empty list", () => {
    expect(tenantOptions([])).toEqual([]);
  });
});

describe("tenantOptions: the representative", () => {
  it("prefers an OWNER over an ADMIN over a member", () => {
    const options = tenantOptions([
      account({ id: "member", tenantId: "t1", role: "USER", email: "m@x.com" }),
      account({ id: "admin", tenantId: "t1", role: "ADMIN", email: "a@x.com" }),
      account({ id: "owner", tenantId: "t1", role: "OWNER", email: "o@x.com" }),
    ]);
    expect(options[0]!.value).toBe("owner");
  });

  it("prefers an ADMIN over a member when there is no OWNER", () => {
    const options = tenantOptions([
      account({ id: "member", tenantId: "t1", role: "USER" }),
      account({ id: "admin", tenantId: "t1", role: "ADMIN" }),
    ]);
    expect(options[0]!.value).toBe("admin");
  });

  it("breaks a rank tie by email, so the choice is stable", () => {
    const options = tenantOptions([
      account({ id: "z", tenantId: "t1", role: "ADMIN", email: "z@x.com" }),
      account({ id: "a", tenantId: "t1", role: "ADMIN", email: "a@x.com" }),
    ]);
    expect(options[0]!.value).toBe("a");
  });

  it("normalises a lowercase role before ranking", () => {
    const options = tenantOptions([
      account({ id: "member", tenantId: "t1", role: "user" }),
      account({ id: "admin", tenantId: "t1", role: "admin" }),
    ]);
    expect(options[0]!.value).toBe("admin");
  });
});

describe("tenantOptions: the label", () => {
  it("names the tenancy by its representative's name", () => {
    const options = tenantOptions([
      account({ id: "a", tenantId: "t1", role: "ADMIN", name: "Acme Admin" }),
    ]);
    expect(options[0]!.label).toBe("Acme Admin");
  });

  it("falls back to the email when the representative is unnamed", () => {
    const options = tenantOptions([
      account({ id: "a", tenantId: "t1", role: "ADMIN", name: null, email: "admin@acme.com" }),
    ]);
    expect(options[0]!.label).toBe("admin@acme.com");
  });

  it("sorts the options alphabetically by label", () => {
    const options = tenantOptions([
      account({ id: "z", tenantId: "t2", role: "ADMIN", name: "Zeta" }),
      account({ id: "a", tenantId: "t1", role: "ADMIN", name: "Alpha" }),
    ]);
    expect(options.map((o) => o.label)).toEqual(["Alpha", "Zeta"]);
  });
});

describe("tenantOptions: the caller's own tenant", () => {
  it("excludes the tenant the owner already belongs to", () => {
    const options = tenantOptions(
      [
        account({ id: "mine", tenantId: "t1", role: "OWNER" }),
        account({ id: "other", tenantId: "t2", role: "ADMIN" }),
      ],
      "t1",
    );
    expect(options.map((o) => o.tenantId)).toEqual(["t2"]);
  });

  it("keeps every tenant when there is nothing to exclude", () => {
    const users = [account({ id: "a", tenantId: "t1" }), account({ id: "b", tenantId: "t2" })];
    expect(tenantOptions(users, null)).toHaveLength(2);
    expect(tenantOptions(users)).toHaveLength(2);
  });
});
