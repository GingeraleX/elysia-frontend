"use client";

import { queryOptions } from "@tanstack/react-query";
import { getAdminUsers, type AdminUser } from "@/lib/api/admin-users";

/**
 * The deployment-wide account list, cached.
 *
 * OWNER-only on the backend. Two surfaces read it — the tenancy picker and the
 * inspector's tenant resolution — so they share one cache rather than each
 * fetching the whole list. The fetcher never throws: it answers `success:false`
 * with an empty list, which the query carries as data so a refused read is a
 * stable empty picker rather than a retry loop.
 */
export const adminUsersKeys = {
  all: () => ["admin", "users"] as const,
};

export function adminUsersQuery() {
  return queryOptions({
    queryKey: adminUsersKeys.all(),
    queryFn: getAdminUsers,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 30_000,
  });
}

/** The tenant an account belongs to, or null when unknown / not yet loaded. */
export function tenantIdForUser(users: AdminUser[] | undefined, userId: string): string | null {
  return users?.find((user) => user.id === userId)?.tenantId ?? null;
}
