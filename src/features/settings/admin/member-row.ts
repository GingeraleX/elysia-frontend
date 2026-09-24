/**
 * member-row.ts — what a tenant admin may do to one member row.
 *
 * The mirror of the backend's guard, so the Access panel never offers a
 * control the server would refuse: only simple USER rows of the tenant are
 * manageable, never a peer admin, an allowlisted account or the signed-in
 * admin themselves. The conditions live here, side by side and tested, the
 * way the owner page keeps its own in `owner/users.ts`.
 */

import type { TenantUser } from "@/lib/api/collection-access";

/** A missing status reads APPROVED: pre-gate accounts can sign in. */
export function statusOf(user: TenantUser): string {
  return String(user.status || "APPROVED").toUpperCase();
}

export interface MemberRowState {
  isSelf: boolean;
  /** A simple USER, not allowlisted, not the acting admin. */
  manageable: boolean;
  /** Offered while the member cannot sign in yet, including rejected ones. */
  canApprove: boolean;
  /** Offered only while waiting — rejecting an approved member is a lockout. */
  canReject: boolean;
  canRemove: boolean;
  status: string;
}

export function memberRowState(user: TenantUser, authUserId: string | undefined): MemberRowState {
  const isSelf = user.id === authUserId;
  const manageable = user.role.toUpperCase() === "USER" && !user.locked && !isSelf;
  const status = statusOf(user);
  return {
    isSelf,
    manageable,
    canApprove: manageable && status !== "APPROVED",
    canReject: manageable && status === "PENDING",
    canRemove: manageable,
    status,
  };
}
