/**
 * OwnerSettings Component - System-level SaaS configuration
 * Infrastructure, endpoints, monitoring, and global settings
 *
 * The tabs live in ./owner. What stays here is the part that cannot be local to
 * one tab: the draft that every tab edits, the two fetches whose results the
 * tab bar outlives (accounts, model library), and the save that commits the
 * draft. A tab therefore renders what it is given and reports what it changed.
 */

"use client";

import React, { useState, useContext, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { OwnerSettings } from "@/app/types/settings";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { ToastContext } from "@/app/components/contexts/toast-context";
import { AuthContext } from "@/app/components/contexts/auth-context";
import {
  AdminUser,
  AdminRole,
  AdminStatus,
  getAdminUsers,
  updateUserRole,
  updateUserStatus,
} from "@/lib/api/admin-users";
import {
  evictModel,
  getModelLibrary,
  startModelDownload,
  type LibraryModel,
  type LibraryPayload,
} from "@/lib/api/model-library";
import OwnerSaveBar from "./owner/save-bar";
import { OwnerLoadingNotice, OwnerAccessNotice } from "./owner/notice";
import OwnerTabNav, { type OwnerTab, type OwnerTabEntry } from "./owner/tab-nav";
import FeaturesTab from "./owner/features-tab";
import InfrastructureTab from "./owner/infrastructure-tab";
import ModelsTab from "./owner/models-tab";
import MonitoringTab from "./owner/monitoring-tab";
import ScalingTab from "./owner/scaling-tab";
import SystemTab from "./owner/system-tab";
import UsersTab from "./owner/users-tab";

interface OwnerSettingsProps {
  settings: OwnerSettings | null;
  onUpdate: (updates: Partial<OwnerSettings>) => Promise<boolean>;
  saving: boolean;
  isOwner: boolean;
}

export default function OwnerSettingsComponent({
  settings,
  onUpdate,
  saving,
  isOwner,
}: OwnerSettingsProps) {
  const [editingSystem, setEditingSystem] = useState(false);
  const [formData, setFormData] = useState<Partial<OwnerSettings>>(settings || {});
  const [activeTab, setActiveTab] = useState<OwnerTab>("system");
  const { t } = useLocalization();
  const { showErrorToast, showSuccessToast, showConfirmModal } = useContext(ToastContext);
  const { user: authUser } = useContext(AuthContext) ?? {};

  // ── Users & Roles tab — OWNER-only, backed by /admin/users* ──
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [savingRoleId, setSavingRoleId] = useState<string | null>(null);
  const [savingStatusId, setSavingStatusId] = useState<string | null>(null);

  // ── Models tab — OWNER-only view of the machine's model library ──
  const [library, setLibrary] = useState<LibraryPayload | null>(null);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [libraryBusy, setLibraryBusy] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError(null);
    const res = await getAdminUsers();
    if (res.success) {
      setUsers(res.users);
    } else {
      // Server messages are localized via Accept-Language
      setUsersError(res.message ?? "Failed to load users");
    }
    setUsersLoading(false);
  }, []);

  const changeUserRole = useCallback(
    async (u: AdminUser, role: AdminRole) => {
      setSavingRoleId(u.id);
      const res = await updateUserRole(u.id, role);
      if (res.success && res.user) {
        setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, role: res.user!.role } : x)));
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
        setUsers((prev) =>
          prev.map((x) =>
            x.id === u.id
              ? { ...x, status: res.user!.status, approvedAt: res.user!.approvedAt }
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
    if (activeTab === "users" && users.length === 0 && !usersLoading && !usersError) {
      loadUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const loadLibrary = useCallback(async () => {
    setLibraryLoading(true);
    const res = await getModelLibrary(true);
    if (res.success) {
      setLibrary(res);
      setLibraryError(null);
    } else {
      // 503 = MODEL_CATALOG_URL unset on the backend, i.e. the service is not
      // wired yet. The server message says so; don't dress it up.
      setLibraryError(res.error ?? "Failed to load the model library");
    }
    setLibraryLoading(false);
  }, []);

  const startDownload = useCallback(
    async (key: string) => {
      setLibraryBusy(key);
      const res = await startModelDownload(key);
      if (res.success) {
        showSuccessToast(t("settings.owner.models.downloadStarted", { model: key }));
      } else {
        showErrorToast(res.error ?? t("settings.owner.models.downloadFailed"));
      }
      setLibraryBusy(null);
      loadLibrary();
    },
    [loadLibrary, showErrorToast, showSuccessToast, t],
  );

  const confirmEvict = useCallback(
    (model: LibraryModel) => {
      showConfirmModal(
        t("settings.owner.models.evictConfirm"),
        t("settings.owner.models.evictConfirmBody", { model: model.key }),
        async () => {
          setLibraryBusy(model.key);
          const res = await evictModel(model.key);
          if (res.success) {
            showSuccessToast(t("settings.owner.models.evictDone", { model: model.key }));
          } else {
            showErrorToast(res.error ?? t("settings.owner.models.evictFailed"));
          }
          setLibraryBusy(null);
          loadLibrary();
        },
      );
    },
    [loadLibrary, showConfirmModal, showErrorToast, showSuccessToast, t],
  );

  // One fetch on open, then a poll while the tab stays open: a download runs as
  // a detached process on the other machine, so the only way to see progress is
  // to ask again.
  useEffect(() => {
    if (activeTab === "models") loadLibrary();
  }, [activeTab, loadLibrary]);

  useEffect(() => {
    if (activeTab !== "models") return;
    const id = setInterval(loadLibrary, 3000);
    return () => clearInterval(id);
  }, [activeTab, loadLibrary]);

  if (!isOwner) {
    return <OwnerAccessNotice />;
  }

  if (!settings) {
    return <OwnerLoadingNotice />;
  }

  const handleSave = async () => {
    const success = await onUpdate(formData);
    if (success) {
      setEditingSystem(false);
    }
  };

  const tabs: readonly OwnerTabEntry[] = [
    { id: "system", label: t("settings.owner.tabs.system"), icon: "⚙️" },
    { id: "infrastructure", label: t("settings.owner.tabs.infrastructure"), icon: "🏗️" },
    { id: "features", label: t("settings.owner.tabs.features"), icon: "✨" },
    { id: "scaling", label: t("settings.owner.tabs.scaling"), icon: "📈" },
    { id: "monitoring", label: t("settings.owner.tabs.monitoring"), icon: "📊" },
    { id: "users", label: t("settings.owner.tabs.users"), icon: "👥" },
    { id: "models", label: t("settings.owner.tabs.models"), icon: "📦" },
  ];

  const roleLabel = (role: string) =>
    role === "ADMIN"
      ? t("settings.owner.users.roleAdmin")
      : role === "OWNER"
        ? t("settings.owner.users.roleOwner")
        : t("settings.owner.users.roleUser");

  /* Approval state. A PENDING account can sign up but not sign in, so the row
     has to say so — otherwise it looks like a normal account that is broken. */
  const statusOf = (u: AdminUser) => String(u.status || "APPROVED").toUpperCase();
  const statusLabel = (status: string) =>
    status === "PENDING"
      ? t("settings.owner.users.statusPending")
      : status === "REJECTED"
        ? t("settings.owner.users.statusRejected")
        : t("settings.owner.users.statusApproved");

  const kindLabel = (kind: string) =>
    kind === "vision"
      ? t("settings.owner.models.kindVision")
      : kind === "snapshot"
        ? t("settings.owner.models.kindSnapshot")
        : t("settings.owner.models.kindText");

  return (
    <div className="flex flex-col gap-6 w-full h-full p-6">
      <OwnerTabNav tabs={tabs} activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Content Sections */}
      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.2 }}
        className="flex-1 overflow-y-auto space-y-6"
      >
        {activeTab === "system" && (
          <SystemTab
            settings={settings}
            formData={formData}
            setFormData={setFormData}
            editingSystem={editingSystem}
            setEditingSystem={setEditingSystem}
            saving={saving}
            onSave={handleSave}
          />
        )}

        {activeTab === "infrastructure" && (
          <InfrastructureTab formData={formData} setFormData={setFormData} />
        )}

        {activeTab === "features" && <FeaturesTab formData={formData} setFormData={setFormData} />}

        {activeTab === "scaling" && <ScalingTab formData={formData} setFormData={setFormData} />}

        {activeTab === "monitoring" && (
          <MonitoringTab formData={formData} setFormData={setFormData} />
        )}

        {activeTab === "users" && (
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
            roleLabel={roleLabel}
            statusOf={statusOf}
            statusLabel={statusLabel}
          />
        )}

        {activeTab === "models" && (
          <ModelsTab
            library={library}
            libraryLoading={libraryLoading}
            libraryError={libraryError}
            libraryBusy={libraryBusy}
            loadLibrary={loadLibrary}
            startDownload={startDownload}
            confirmEvict={confirmEvict}
            kindLabel={kindLabel}
          />
        )}
      </motion.div>

      {editingSystem && <OwnerSaveBar saving={saving} onSave={handleSave} />}
    </div>
  );
}
