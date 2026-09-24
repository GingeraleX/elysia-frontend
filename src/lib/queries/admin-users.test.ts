/**
 * admin-users.test.ts — the shared account list and the tenant resolution.
 *
 * The picker and the inspector read ONE cached account list, and the inspector
 * turns the account it is named for into the tenant id its preset and ERP-user
 * panels need. That resolution must answer null until the list lands, so a panel
 * waits rather than labelling the caller's own tenant as the target's.
 */
import { describe, expect, it, mock } from "bun:test";
import type { AdminUser } from "@/lib/api/admin-users";

void mock.module("@/lib/eden", () => ({ api: {} }));
void mock.module("@/lib/auth-headers", () => ({ authHeaders: () => ({}) }));
const { tenantIdForUser, adminUsersQuery, adminUsersKeys } = await import("./admin-users");

const user = (id: string, tenantId: string | null): AdminUser => ({
  id,
  email: `${id}@example.test`,
  name: null,
  tenantId,
  role: "ADMIN",
  createdAt: "",
});

describe("tenantIdForUser", () => {
  const users = [user("a", "tenant-a"), user("b", "tenant-b"), user("c", null)];

  it("resolves the account's tenant", () => {
    expect(tenantIdForUser(users, "b")).toBe("tenant-b");
  });

  it("is null for an account that belongs to no tenant", () => {
    expect(tenantIdForUser(users, "c")).toBeNull();
  });

  it("is null for an account the list does not contain", () => {
    expect(tenantIdForUser(users, "zzz")).toBeNull();
  });

  it("is null before the list loads, so a panel waits rather than guessing", () => {
    expect(tenantIdForUser(undefined, "a")).toBeNull();
  });
});

describe("adminUsersQuery", () => {
  it("is one shared cache entry for the picker and the inspector", () => {
    expect([...adminUsersQuery().queryKey]).toEqual(["admin", "users"]);
    expect([...adminUsersQuery().queryKey]).toEqual([...adminUsersKeys.all()]);
  });

  it("does not retry a refusal and holds the list briefly", () => {
    expect(adminUsersQuery().retry).toBe(false);
    expect(adminUsersQuery().staleTime).toBe(30_000);
    expect(adminUsersQuery().refetchOnWindowFocus).toBe(false);
  });
});
