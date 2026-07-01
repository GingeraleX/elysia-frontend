/**
 * The tenancies an OWNER can inspect, from the account list.
 *
 * `getAdminUsers` returns every account with its `tenantId`, but no tenant
 * name. A tenancy is therefore identified the way Users & Roles already
 * identifies it — by the admin who runs it. Each tenant is mapped to one
 * representative account (an OWNER before an ADMIN before a member), and the
 * selector offers that account's id: the config API is user-scoped, and the
 * backend resolves the tenant from the user an OWNER names, so the id is the
 * address rather than the raw tenantId.
 *
 * Pure and React-free so the grouping, the representative precedence and the
 * exclusion of the caller's own tenant are characterizable without a renderer.
 */
import type { AdminUser } from "@/lib/api/admin-users";

export interface TenantOption {
  /** The representative account's id — what `?tenant=` carries. */
  value: string;
  /** How the tenancy is labelled: its admin's name, or email when unnamed. */
  label: string;
  tenantId: string;
}

function roleRank(user: AdminUser): number {
  const role = String(user.role).toUpperCase();
  if (role === "OWNER") return 0;
  if (role === "ADMIN") return 1;
  return 2;
}

function representative(members: AdminUser[]): AdminUser {
  return [...members].sort(
    (a, b) => roleRank(a) - roleRank(b) || a.email.localeCompare(b.email),
  )[0]!;
}

/**
 * One option per tenancy, alphabetical by label. The caller's own tenant is
 * excluded — "My configuration" already covers it, and offering it twice would
 * be two addresses for the same record.
 */
export function tenantOptions(users: AdminUser[], excludeTenantId?: string | null): TenantOption[] {
  const byTenant = new Map<string, AdminUser[]>();
  for (const user of users) {
    if (!user.tenantId) continue;
    if (excludeTenantId && user.tenantId === excludeTenantId) continue;
    const members = byTenant.get(user.tenantId);
    if (members) members.push(user);
    else byTenant.set(user.tenantId, [user]);
  }

  const options: TenantOption[] = [];
  for (const [tenantId, members] of byTenant) {
    const rep = representative(members);
    options.push({ value: rep.id, label: rep.name || rep.email, tenantId });
  }
  return options.sort((a, b) => a.label.localeCompare(b.label));
}
