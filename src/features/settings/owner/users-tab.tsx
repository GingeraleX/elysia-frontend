/**
 * Users & Roles: every account across the system, nested under its approver.
 *
 * A PENDING account can register but not sign in, so the row has to say so —
 * otherwise it reads as a normal account that is broken. The super-admin
 * allowlist row and the signed-in owner's own row are read-only here.
 *
 * Accounts are grouped under the admin who approved them (the owner's "users
 * inside their admins"), each group a collapsible Panel. The surface is the
 * shared kit (Panel, Notice, EmptyState, StatusPill, Button) and theme tokens
 * only, so it re-themes with the rest of the application.
 */

"use client";

import { useContext, useState } from "react";
import {
  IoChevronDownOutline,
  IoChevronForwardOutline,
  IoHelpCircleOutline,
  IoPeopleOutline,
  IoPersonOutline,
  IoRefreshOutline,
  IoSettingsOutline,
  IoShieldCheckmarkOutline,
} from "react-icons/io5";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { StatusPill } from "@/components/ui/status";
import type { AdminRole, AdminStatus, AdminUser } from "@/lib/api/admin-users";
import { useLocalization } from "@/contexts/localization-context";
import { RouterContext } from "@/contexts/router-context";
import { roleLabel, statusLabel, statusOf, statusTone } from "./labels";
import { readRole, userRow } from "./users";
import { groupUsers, type UserGroup } from "./user-groups";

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
}: UsersTabProps) {
  const { t } = useLocalization();
  const { changePage } = useContext(RouterContext);
  // Jump straight into this account's tenant configuration, carrying the target
  // user id the inspector loads. Same destination the Configuration selector
  // writes, so the two entry points stay in sync.
  const inspect = (userId: string) =>
    changePage("settings", { section: "configuration", tenant: userId });
  // Groups start expanded: an owner opening the page should see the accounts,
  // not a wall of collapsed headers they have to click through.
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const toggle = (key: string) => setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  const groups = groupUsers(users);

  return (
    <div className="flex flex-col gap-4">
      <Panel>
        <PanelHeader
          icon={<IoPeopleOutline />}
          iconClassName="bg-accent"
          title={t("settings.owner.users.title")}
          action={{
            label: usersLoading
              ? t("settings.owner.users.loading")
              : t("settings.owner.users.reload"),
            icon: <IoRefreshOutline />,
            onClick: loadUsers,
          }}
        />
        <p className="text-sm text-secondary">{t("settings.owner.users.description")}</p>
      </Panel>

      {usersError ? (
        <Notice tone="error">{usersError}</Notice>
      ) : !usersLoading && users.length === 0 ? (
        <EmptyState title={t("settings.owner.users.empty")} />
      ) : (
        groups.map((group) => {
          const open = !collapsed[group.key];
          return (
            <Panel key={group.key}>
              <button
                type="button"
                onClick={() => toggle(group.key)}
                aria-expanded={open}
                className="flex w-full items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 rounded-lg"
              >
                <span className="text-secondary">
                  {open ? <IoChevronDownOutline /> : <IoChevronForwardOutline />}
                </span>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
                  <GroupIcon kind={group.kind} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-primary">
                    <GroupTitle group={group} />
                  </span>
                  {group.kind === "admin" && group.admin && (
                    <span className="block truncate text-xs text-secondary">
                      {roleLabel(t, group.admin.role)}
                      {group.admin.name ? ` · ${group.admin.name}` : ""}
                    </span>
                  )}
                </span>
                <StatusPill
                  label={t("settings.owner.users.groupCount", { count: group.members.length })}
                />
              </button>

              {open && (
                <PanelBody className="mt-3 gap-0 divide-y divide-border/50 border-t border-border/50 pt-1">
                  {group.members.map((u) => (
                    <AccountRow
                      key={u.id}
                      user={u}
                      authUserId={authUserId}
                      savingRoleId={savingRoleId}
                      savingStatusId={savingStatusId}
                      changeUserRole={changeUserRole}
                      changeUserStatus={changeUserStatus}
                      onInspect={inspect}
                    />
                  ))}
                </PanelBody>
              )}
            </Panel>
          );
        })
      )}
    </div>
  );
}

function GroupIcon({ kind }: { kind: UserGroup["kind"] }) {
  if (kind === "allowlist") return <IoShieldCheckmarkOutline />;
  if (kind === "unassigned") return <IoHelpCircleOutline />;
  return <IoPersonOutline />;
}

function GroupTitle({ group }: { group: UserGroup }) {
  const { t } = useLocalization();
  if (group.kind === "allowlist") return <>{t("settings.owner.users.groupAllowlist")}</>;
  if (group.kind === "unassigned") return <>{t("settings.owner.users.groupUnassigned")}</>;
  return <>{group.admin?.email ?? group.adminEmail}</>;
}

interface AccountRowProps {
  user: AdminUser;
  authUserId: string | undefined;
  savingRoleId: string | null;
  savingStatusId: string | null;
  changeUserRole: (user: AdminUser, role: AdminRole) => void;
  changeUserStatus: (user: AdminUser, status: AdminStatus) => void;
  onInspect: (userId: string) => void;
}

function AccountRow({
  user: u,
  authUserId,
  savingRoleId,
  savingStatusId,
  changeUserRole,
  changeUserStatus,
  onInspect,
}: AccountRowProps) {
  const { t } = useLocalization();
  const row = userRow(u, authUserId);
  const status = statusOf(u);
  return (
    <div className="flex flex-wrap items-center gap-4 py-3 first:pt-2 last:pb-0">
      <div className="min-w-[200px] flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-primary">
          {u.email}
          {row.isSelf && <StatusPill label={t("settings.owner.users.you")} />}
          {u.locked && (
            <StatusPill
              label={t("settings.owner.users.locked")}
              className="border-error/40 bg-error/10 text-error"
            />
          )}
          <StatusPill label={statusLabel(t, status)} className={statusTone(status)} />
        </p>
        <p className="mt-0.5 truncate text-xs text-secondary">
          {u.name ? `${u.name} · ` : ""}
          {u.tenantId ?? "—"}
        </p>
      </div>
      {row.canInspect && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => onInspect(u.id)}
          aria-label={t("settings.owner.users.inspect")}
        >
          <IoSettingsOutline />
          {t("settings.owner.users.inspect")}
        </Button>
      )}
      {/* Approval gate. Re-approving a rejected account is allowed; rejecting an
      approved one is not offered here — that is a lockout, not a signup decision. */}
      {row.canApprove && (
        <Button
          variant="accept"
          size="sm"
          onClick={() => changeUserStatus(u, "APPROVED")}
          disabled={savingStatusId === u.id}
        >
          {t("settings.owner.users.approve")}
        </Button>
      )}
      {row.canReject && (
        <Button
          variant="destructive"
          size="sm"
          onClick={() => changeUserStatus(u, "REJECTED")}
          disabled={savingStatusId === u.id}
        >
          {t("settings.owner.users.reject")}
        </Button>
      )}
      {row.readOnly ? (
        // Super-admin & own account: role is immutable from here
        <span className="text-sm font-medium text-secondary">{roleLabel(t, u.role)}</span>
      ) : (
        <select
          value={u.role}
          disabled={savingRoleId === u.id}
          onChange={(e) => changeUserRole(u, readRole(e.target.value))}
          className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-50"
        >
          <option value="USER">{t("settings.owner.users.roleUser")}</option>
          <option value="ADMIN">{t("settings.owner.users.roleAdmin")}</option>
          {/* OWNER is intentionally not offered — it belongs to the OWNER_EMAILS
          allowlist and the backend refuses it */}
        </select>
      )}
    </div>
  );
}
