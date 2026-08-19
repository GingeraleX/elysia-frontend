/**
 * Users & Roles section — the owner's account oversight, wired to /admin/users*.
 *
 * The data logic that used to live in the decomposed console sits here: the
 * fetch, the role change and the approval gate, each resyncing from the server
 * on failure so a control never shows a state the backend refused. The tab is
 * presentational; this owns the state and reports it down.
 *
 * Mounted only when the hub resolves the "users" section for an OWNER, so the
 * fetch runs on mount rather than behind a tab guard.
 */

"use client";

import { useCallback, useContext, useEffect, useState } from "react";
import { AuthContext } from "@/contexts/auth-context";
import { ToastContext } from "@/contexts/toast-context";
import { useLocalization } from "@/contexts/localization-context";
import {
  getAdminUsers,
  updateUserRole,
  updateUserStatus,
  type AdminRole,
  type AdminStatus,
  type AdminUser,
} from "@/lib/api/admin-users";
import UsersTab from "./users-tab";

export default function UsersSection() {
  const { t } = useLocalization();
  const { showErrorToast, showSuccessToast } = useContext(ToastContext);
  const { user: authUser } = useContext(AuthContext) ?? {};

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [savingRoleId, setSavingRoleId] = useState<string | null>(null);
  const [savingStatusId, setSavingStatusId] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError(null);
    const res = await getAdminUsers();
    if (res.success) {
      setUsers(res.users);
    } else {
      // Server messages are localized via Accept-Language.
      setUsersError(res.message ?? t("settings.owner.users.failedSave"));
    }
    setUsersLoading(false);
  }, [t]);

  const changeUserRole = useCallback(
    async (u: AdminUser, role: AdminRole) => {
      setSavingRoleId(u.id);
      const res = await updateUserRole(u.id, role);
      if (res.success && res.user) {
        const updated = res.user;
        setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, role: updated.role } : x)));
        showSuccessToast(t("settings.owner.users.roleUpdated", { email: u.email }));
      } else {
        showErrorToast(res.message ?? t("settings.owner.users.failedSave"));
        loadUsers(); // resync so selects reflect the true server state
      }
      setSavingRoleId(null);
    },
    [loadUsers, showErrorToast, showSuccessToast, t],
  );

  const changeUserStatus = useCallback(
    async (u: AdminUser, status: AdminStatus) => {
      setSavingStatusId(u.id);
      const res = await updateUserStatus(u.id, status);
      if (res.success && res.user) {
        const updated = res.user;
        setUsers((prev) =>
          prev.map((x) =>
            x.id === u.id
              ? {
                  ...x,
                  status: updated.status,
                  approvedAt: updated.approvedAt,
                  approvedBy: updated.approvedBy,
                }
              : x,
          ),
        );
        showSuccessToast(t("settings.owner.users.statusUpdated", { email: u.email }));
      } else {
        showErrorToast(res.message ?? t("settings.owner.users.failedSave"));
        loadUsers(); // resync so the badges reflect the true server state
      }
      setSavingStatusId(null);
    },
    [loadUsers, showErrorToast, showSuccessToast, t],
  );

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  return (
    <UsersTab
      users={users}
      usersLoading={usersLoading}
      usersError={usersError}
      savingRoleId={savingRoleId}
      savingStatusId={savingStatusId}
      authUserId={authUser?.id}
      loadUsers={loadUsers}
      changeUserRole={changeUserRole}
      changeUserStatus={changeUserStatus}
    />
  );
}
