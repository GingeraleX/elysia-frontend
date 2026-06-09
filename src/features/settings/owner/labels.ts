/**
 * labels.ts — how a role, an approval state and a model kind are named.
 *
 * The labels live here because three call sites disagreed about the default:
 * `statusOf` treated a missing status as approved (correct — accounts created
 * before the approval gate have no row state), and nothing treated an unknown
 * role as anything in particular, so a role the backend adds later would render
 * as a blank cell.
 *
 * The tones are here for the same reason: approved must be green and rejected
 * red, and that mapping is the one thing about these badges that can be wrong.
 */

import type { AdminUser } from "@/lib/api/admin-users";

/** The subset of the localization hook these helpers need. */
import type { Translate } from "@/contexts/localization-context";

export type { Translate } from "@/contexts/localization-context";

/**
 * The approval state a row shows.
 *
 * A missing status is APPROVED: the column was added after accounts already
 * existed, and those accounts can sign in. Reading the absence as PENDING would
 * have shown every pre-existing user as awaiting approval.
 */
export function statusOf(user: AdminUser): string {
  return String(user.status || "APPROVED").toUpperCase();
}

export function statusLabel(t: Translate, status: string): string {
  if (status === "PENDING") return t("settings.owner.users.statusPending");
  if (status === "REJECTED") return t("settings.owner.users.statusRejected");
  return t("settings.owner.users.statusApproved");
}

export function roleLabel(t: Translate, role: string): string {
  if (role === "ADMIN") return t("settings.owner.users.roleAdmin");
  if (role === "OWNER") return t("settings.owner.users.roleOwner");
  return t("settings.owner.users.roleUser");
}

export function kindLabel(t: Translate, kind: string): string {
  if (kind === "vision") return t("settings.owner.models.kindVision");
  if (kind === "snapshot") return t("settings.owner.models.kindSnapshot");
  return t("settings.owner.models.kindText");
}

/** Badge colours for the approval state. Unknown states read as waiting. */
export function statusTone(status: string): string {
  if (status === "APPROVED") {
    return "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400";
  }
  if (status === "REJECTED") {
    return "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400";
  }
  return "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400";
}

/** Badge colour for a model that is on disk or not. */
export function presenceTone(present: boolean): string {
  return present
    ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
    : "bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400";
}
