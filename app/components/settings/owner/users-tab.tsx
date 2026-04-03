/**
 * Users & Roles: every account across the system, with the approval gate.
 *
 * A PENDING account can register but not sign in, so the row has to say so —
 * otherwise it reads as a normal account that is broken. The super-admin
 * allowlist row and the signed-in owner's own row are read-only here.
 */

"use client";

import type { AdminRole, AdminStatus, AdminUser } from "@/lib/api/admin-users";
import { useLocalization } from "@/app/components/contexts/localization-context";

interface UsersTabProps {
  users: AdminUser[];
  usersLoading: boolean;
  usersError: string | null;
  savingRoleId: string | null;
  savingStatusId: string | null;
  authUserId: string | undefined;
  loadUsers: () => void;
  changeUserRole: (user: AdminUser, role: AdminRole) => void;
  changeUserStatus: (user: AdminUser, status: AdminStatus) => void;
  roleLabel: (role: string) => string;
  statusOf: (user: AdminUser) => string;
  statusLabel: (status: string) => string;
}

export default function UsersTab({
  users,
  usersLoading,
  usersError,
  savingRoleId,
  savingStatusId,
  authUserId,
  loadUsers,
  changeUserRole,
  changeUserStatus,
  roleLabel,
  statusOf,
  statusLabel,
}: UsersTabProps) {
  const { t } = useLocalization();
  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 flex justify-between items-center gap-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            {t("settings.owner.users.title")}
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {t("settings.owner.users.description")}
          </p>
        </div>
        <button
          onClick={loadUsers}
          disabled={usersLoading}
          className="px-4 py-2 rounded-lg text-sm font-medium bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-800/40 transition-colors disabled:opacity-50"
        >
          {usersLoading ? t("settings.owner.users.loading") : t("settings.owner.users.reload")}
        </button>
      </div>

      {usersError ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 text-sm text-red-600 dark:text-red-400">
          {usersError}
        </div>
      ) : !usersLoading && users.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 text-sm text-gray-500 dark:text-gray-400">
          {t("settings.owner.users.empty")}
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700">
          {users.map((u) => {
            const isSelf = u.id === authUserId;
            const readOnly = u.locked || isSelf;
            return (
              <div key={u.id} className="p-4 flex items-center gap-4 flex-wrap">
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-medium text-gray-900 dark:text-white flex items-center gap-2 flex-wrap">
                    {u.email}
                    {isSelf && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                        {t("settings.owner.users.you")}
                      </span>
                    )}
                    {u.locked && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400">
                        {t("settings.owner.users.locked")}
                      </span>
                    )}
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        statusOf(u) === "APPROVED"
                          ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                          : statusOf(u) === "REJECTED"
                            ? "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400"
                            : "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
                      }`}
                    >
                      {statusLabel(statusOf(u))}
                    </span>
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                    {u.name ? `${u.name} · ` : ""}
                    {u.tenantId ?? "—"}
                  </p>
                </div>
                {/* Approval gate. Re-approving a rejected account is allowed;
                rejecting an approved one is not offered here — that is a
                lockout, not a signup decision. */}
                {!u.locked && !isSelf && statusOf(u) !== "APPROVED" && (
                  <button
                    onClick={() => changeUserStatus(u, "APPROVED")}
                    disabled={savingStatusId === u.id}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50"
                  >
                    {t("settings.owner.users.approve")}
                  </button>
                )}
                {!u.locked && !isSelf && statusOf(u) === "PENDING" && (
                  <button
                    onClick={() => changeUserStatus(u, "REJECTED")}
                    disabled={savingStatusId === u.id}
                    className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 text-sm font-medium hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50"
                  >
                    {t("settings.owner.users.reject")}
                  </button>
                )}
                {readOnly ? (
                  // Super-admin & own account: role is immutable from here
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    {roleLabel(u.role)}
                  </span>
                ) : (
                  <select
                    value={u.role}
                    disabled={savingRoleId === u.id}
                    onChange={(e) => changeUserRole(u, e.target.value as AdminRole)}
                    className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50"
                  >
                    <option value="USER">{t("settings.owner.users.roleUser")}</option>
                    <option value="ADMIN">{t("settings.owner.users.roleAdmin")}</option>
                    {/* OWNER is intentionally not offered — it belongs to the
                    OWNER_EMAILS allowlist and the backend refuses it */}
                  </select>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
