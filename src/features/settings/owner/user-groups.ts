/**
 * user-groups.ts — accounts nested under whoever approved them.
 *
 * The owner asked for "users inside their admins": rather than one flat list of
 * every account, the page groups each account under the admin who approved it
 * (`approvedBy`), so expanding a manager reveals the people they let in.
 *
 * `approvedBy` is the approving admin's email, the literal "allowlist" for an
 * auto-approved OWNER, or null for an account that was never approved through
 * the gate (pending, rejected, or created before the column existed). Those are
 * the three kinds of group, and an account belongs to exactly one.
 */

import type { AdminUser } from "@/lib/api/admin-users";

export type UserGroupKind = "admin" | "allowlist" | "unassigned";

export interface UserGroup {
  /** Stable key for React and the collapse state. */
  key: string;
  kind: UserGroupKind;
  /** The approving admin's email, for an "admin" group; null otherwise. */
  adminEmail: string | null;
  /** The approver's own account row, when it is in the list. */
  admin: AdminUser | null;
  /** The accounts approved by this admin (or auto-approved / unassigned). */
  members: AdminUser[];
}

const ALLOWLIST = "allowlist";

/** The group an account falls in, from its `approvedBy` alone. */
function groupKeyOf(user: AdminUser): {
  key: string;
  kind: UserGroupKind;
  adminEmail: string | null;
} {
  const approver = (user.approvedBy ?? "").trim();
  if (approver.toLowerCase() === ALLOWLIST) {
    return { key: ALLOWLIST, kind: "allowlist", adminEmail: null };
  }
  // An email is the only other value the gate writes; anything else (empty, a
  // stray string) reads as "never approved through the gate".
  if (approver.includes("@")) {
    const email = approver.toLowerCase();
    return { key: `admin:${email}`, kind: "admin", adminEmail: email };
  }
  return { key: "unassigned", kind: "unassigned", adminEmail: null };
}

const KIND_ORDER: Record<UserGroupKind, number> = { admin: 0, allowlist: 1, unassigned: 2 };

/**
 * Group every account under its approver.
 *
 * Admin groups come first (alphabetical by the admin's email), then the
 * allowlist, then the unassigned — so the managers and their people read before
 * the loose accounts. Members are alphabetical by email within a group.
 */
export function groupUsers(users: AdminUser[]): UserGroup[] {
  const byEmail = new Map(users.map((u) => [u.email.toLowerCase(), u]));
  const groups = new Map<string, UserGroup>();

  for (const user of users) {
    const { key, kind, adminEmail } = groupKeyOf(user);
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        kind,
        adminEmail,
        admin: adminEmail ? (byEmail.get(adminEmail) ?? null) : null,
        members: [],
      };
      groups.set(key, group);
    }
    group.members.push(user);
  }

  const ordered = [...groups.values()];
  for (const group of ordered) {
    group.members.sort((a, b) => a.email.localeCompare(b.email));
  }
  ordered.sort((a, b) => {
    const byKind = KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
    if (byKind !== 0) return byKind;
    return (a.adminEmail ?? a.key).localeCompare(b.adminEmail ?? b.key);
  });
  return ordered;
}
