/**
 * users.ts — what an owner may do to one account row.
 *
 * The row's controls were four inline conditions in the middle of a `.map`, and
 * getting one wrong is how an owner locks themselves out: the approve button,
 * the reject button and the role select each had to exclude a different set of
 * rows. The conditions are here so they can be read side by side and tested.
 */

import type { AdminRole, AdminUser } from "@/lib/api/admin-users";
import { statusOf } from "./labels";

/**
 * The roles the OWNER page offers.
 *
 * OWNER is deliberately absent: it belongs to the `OWNER_EMAILS` allowlist and
 * the backend refuses the promotion, so offering it would be a control that
 * always fails.
 */
export const ASSIGNABLE_ROLES = ["USER", "ADMIN"] as const satisfies readonly AdminRole[];

export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export function readRole(raw: string): AssignableRole {
  // Checked against the options the select actually offers rather than cast: a
  // stale draft from a deployment that offered another role cannot be saved back
  // as a value the backend would refuse.
  return ASSIGNABLE_ROLES.find((role) => role === raw) ?? "USER";
}

export interface UserRow {
  /** The signed-in owner's own account. */
  isSelf: boolean;
  /** True for the super-admin allowlist and for the owner's own row. */
  readOnly: boolean;
  /** Offered for any account that cannot sign in yet, including rejected ones. */
  canApprove: boolean;
  /** Offered only while waiting, and withdrawn once decided. */
  canReject: boolean;
  /**
   * Jump into this account's tenant configuration. Offered for any account that
   * belongs to a tenant other than the owner's own row — inspecting your own
   * config is just the Configuration page, with no target. Independent of
   * `readOnly`: a locked super-admin's role cannot be edited, but their tenant's
   * configuration can still be inspected.
   */
  canInspect: boolean;
}

export function userRow(user: AdminUser, authUserId: string | undefined): UserRow {
  const isSelf = user.id === authUserId;
  const readOnly = Boolean(user.locked) || isSelf;
  const status = statusOf(user);
  return {
    isSelf,
    readOnly,
    // Re-approving a rejected account is allowed; approving one that is already
    // approved would only churn the audit log.
    canApprove: !readOnly && status !== "APPROVED",
    canReject: !readOnly && status === "PENDING",
    canInspect: !isSelf && Boolean(user.tenantId),
  };
}
