/**
 * OwnerSettings Component - System-level SaaS configuration
 * Infrastructure, endpoints, monitoring, and global settings
 */

"use client";

import React, { useState, useContext, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { OwnerSettings } from "@/app/types/settings";
import { MdEdit, MdSave, MdClose } from "react-icons/md";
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
} from "@/app/api/admin-users";
import {
  evictModel,
  formatBytes,
  getModelLibrary,
  startModelDownload,
  type LibraryModel,
  type LibraryPayload,
} from "@/app/api/model-library";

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
  const [activeTab, setActiveTab] = useState<
    "system" | "infrastructure" | "features" | "scaling" | "monitoring" | "users" | "models"
  >("system");
  const { t } = useLocalization();
  const { showErrorToast, showSuccessToast, showConfirmModal } =
    useContext(ToastContext);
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
        setUsers((prev) =>
          prev.map((x) => (x.id === u.id ? { ...x, role: res.user!.role } : x))
        );
        showSuccessToast(t("settings.owner.users.roleUpdated", { email: u.email }));
      } else {
        showErrorToast(res.message ?? t("settings.owner.users.failedSave"));
        loadUsers(); // resync so selects reflect the true server state
      }
      setSavingRoleId(null);
    },
    [loadUsers, showErrorToast, showSuccessToast, t]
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
              : x
          )
        );
        showSuccessToast(t("settings.owner.users.statusUpdated", { email: u.email }));
      } else {
        showErrorToast(res.message ?? t("settings.owner.users.failedSave"));
        loadUsers(); // resync so the badges reflect the true server state
      }
      setSavingStatusId(null);
    },
    [loadUsers, showErrorToast, showSuccessToast, t]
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
    [loadLibrary, showErrorToast, showSuccessToast, t]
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
        }
      );
    },
    [loadLibrary, showConfirmModal, showErrorToast, showSuccessToast, t]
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
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4">
        <div className="text-6xl">🔐</div>
        <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
          {t("settings.owner.accessRequired")}
        </h3>
        <p className="text-gray-600 dark:text-gray-400">
          {t("settings.owner.accessRequiredDesc")}
        </p>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        {t("settings.loadingSettings")}
      </div>
    );
  }

  const handleSave = async () => {
    const success = await onUpdate(formData);
    if (success) {
      setEditingSystem(false);
    }
  };

  const tabs = [
    { id: "system", label: t("settings.owner.tabs.system"), icon: "⚙️" },
    { id: "infrastructure", label: t("settings.owner.tabs.infrastructure"), icon: "🏗️" },
    { id: "features", label: t("settings.owner.tabs.features"), icon: "✨" },
    { id: "scaling", label: t("settings.owner.tabs.scaling"), icon: "📈" },
    { id: "monitoring", label: t("settings.owner.tabs.monitoring"), icon: "📊" },
    { id: "users", label: t("settings.owner.tabs.users"), icon: "👥" },
    { id: "models", label: t("settings.owner.tabs.models"), icon: "📦" },
  ] as const;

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
      {/* Tab Navigation */}
      <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700 overflow-x-auto pb-4">
        {tabs.map((tab) => (
          <motion.button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-lg whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-b-2 border-red-600"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            {tab.icon} {tab.label}
          </motion.button>
        ))}
      </div>

      {/* Content Sections */}
      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.2 }}
        className="flex-1 overflow-y-auto space-y-6"
      >
        {/* SYSTEM TAB */}
        {activeTab === "system" && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 flex justify-between items-center">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  System Configuration
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Core system settings and versioning
                </p>
              </div>
              <button
                onClick={() => {
                  if (editingSystem) {
                    handleSave();
                  } else {
                    setEditingSystem(true);
                  }
                }}
                disabled={saving}
                className="p-2 rounded-lg hover:bg-red-100 dark:hover:bg-red-800 transition-colors text-red-600 dark:text-red-400 disabled:opacity-50"
              >
                {editingSystem ? (
                  <MdSave size={24} />
                ) : (
                  <MdEdit size={24} />
                )}
              </button>
              {editingSystem && (
                <button
                  onClick={() => {
                    setEditingSystem(false);
                    setFormData(settings);
                  }}
                  className="p-2 rounded-lg hover:bg-red-100 dark:hover:bg-red-800 transition-colors text-red-600 dark:text-red-400"
                >
                  <MdClose size={24} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                <p className="text-xs text-red-600 dark:text-red-400">
                  System Name
                </p>
                <p className="text-lg font-semibold text-red-900 dark:text-red-200">
                  {settings.systemName}
                </p>
              </div>
              <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                <p className="text-xs text-red-600 dark:text-red-400">
                  Version
                </p>
                <p className="text-lg font-semibold text-red-900 dark:text-red-200">
                  {settings.systemVersion}
                </p>
              </div>
            </div>

            {editingSystem && (
              <div className="space-y-4">
                <label className="block">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    System Name
                  </span>
                  <input
                    type="text"
                    value={formData.systemName || ""}
                    onChange={(e) =>
                      setFormData({ ...formData, systemName: e.target.value })
                    }
                    className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    System Version
                  </span>
                  <input
                    type="text"
                    value={formData.systemVersion || ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        systemVersion: e.target.value,
                      })
                    }
                    className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Environment
                  </span>
                  <select
                    value={formData.environment || "production"}
                    onChange={(e) =>
                      setFormData({ ...formData, environment: e.target.value as OwnerSettings["environment"] })
                    }
                    className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                  >
                    <option value="development">Development</option>
                    <option value="staging">Staging</option>
                    <option value="production">Production</option>
                  </select>
                </label>
              </div>
            )}

            {/* Maintenance Mode */}
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
              <label className="flex items-center justify-between mb-4">
                <div>
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Maintenance Mode
                  </span>
                  {settings.maintenanceMode && (
                    <div className="mt-2 inline-block px-3 py-1 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 rounded text-xs font-medium">
                      🚧 Active
                    </div>
                  )}
                </div>
                <input
                  type="checkbox"
                  checked={formData.maintenanceMode || false}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      maintenanceMode: e.target.checked,
                    })
                  }
                  className="w-5 h-5 rounded cursor-pointer"
                />
              </label>
              {formData.maintenanceMode && (
                <input
                  type="text"
                  value={formData.maintenanceMessage || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      maintenanceMessage: e.target.value,
                    })
                  }
                  placeholder="Maintenance message..."
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              )}
            </div>
          </div>
        )}

        {/* INFRASTRUCTURE TAB */}
        {activeTab === "infrastructure" && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
              <label className="block mb-4">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  API Endpoint
                </span>
                <input
                  type="text"
                  value={formData.apiEndpoint || ""}
                  onChange={(e) =>
                    setFormData({ ...formData, apiEndpoint: e.target.value })
                  }
                  className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </label>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
              <label className="block mb-4">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  WebSocket Endpoint
                </span>
                <input
                  type="text"
                  value={formData.wsEndpoint || ""}
                  onChange={(e) =>
                    setFormData({ ...formData, wsEndpoint: e.target.value })
                  }
                  className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </label>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
              <label className="block mb-4">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Weaviate Cluster
                </span>
                <input
                  type="text"
                  value={formData.weaviateCluster || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      weaviateCluster: e.target.value,
                    })
                  }
                  className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </label>
            </div>
          </div>
        )}

        {/* FEATURES TAB */}
        {activeTab === "features" && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
              <label className="flex items-center gap-3 mb-4">
                <input
                  type="checkbox"
                  checked={formData.enableNewFeatures || false}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      enableNewFeatures: e.target.checked,
                    })
                  }
                  className="w-5 h-5 rounded cursor-pointer"
                />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Enable New Features
                </span>
              </label>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
              <label className="flex items-center gap-3 mb-4">
                <input
                  type="checkbox"
                  checked={formData.enableAnalytics || false}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      enableAnalytics: e.target.checked,
                    })
                  }
                  className="w-5 h-5 rounded cursor-pointer"
                />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Enable Analytics
                </span>
              </label>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
              <label className="block mb-4">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Update Channel
                </span>
                <select
                  value={formData.updateChannel || "stable"}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      updateChannel: e.target.value as OwnerSettings["updateChannel"],
                    })
                  }
                  className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="stable">Stable</option>
                  <option value="beta">Beta</option>
                  <option value="dev">Development</option>
                </select>
              </label>
            </div>
          </div>
        )}

        {/* SCALING TAB */}
        {activeTab === "scaling" && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Max Tenants
                </span>
                <input
                  type="number"
                  value={formData.maxTenants || 0}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      maxTenants: parseInt(e.target.value) || 0,
                    })
                  }
                  className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </label>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Max Users (Global)
                </span>
                <input
                  type="number"
                  value={formData.maxUsersGlobal || 0}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      maxUsersGlobal: parseInt(e.target.value) || 0,
                    })
                  }
                  className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
                <label className="block">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Global Rate Limit (req/min)
                  </span>
                  <input
                    type="number"
                    value={formData.globalRateLimit || 0}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        globalRateLimit: parseInt(e.target.value) || 0,
                      })
                    }
                    className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </label>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
                <label className="block">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    User Rate Limit (req/min)
                  </span>
                  <input
                    type="number"
                    value={formData.userRateLimit || 0}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        userRateLimit: parseInt(e.target.value) || 0,
                      })
                    }
                    className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {/* MONITORING TAB */}
        {activeTab === "monitoring" && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={formData.monitoringEnabled || false}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      monitoringEnabled: e.target.checked,
                    })
                  }
                  className="w-5 h-5 rounded cursor-pointer"
                />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Enable Monitoring
                </span>
              </label>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Logging Level
                </span>
                <select
                  value={formData.loggingLevel || "info"}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      loggingLevel: e.target.value as OwnerSettings["loggingLevel"],
                    })
                  }
                  className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="debug">Debug</option>
                  <option value="info">Info</option>
                  <option value="warn">Warning</option>
                  <option value="error">Error</option>
                </select>
              </label>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={formData.alertingEnabled || false}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      alertingEnabled: e.target.checked,
                    })
                  }
                  className="w-5 h-5 rounded cursor-pointer"
                />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Enable Alerting
                </span>
              </label>
              {formData.alertingEnabled && (
                <input
                  type="email"
                  value={formData.alertEmail || ""}
                  onChange={(e) =>
                    setFormData({ ...formData, alertEmail: e.target.value })
                  }
                  placeholder="alerts@example.com"
                  className="mt-4 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              )}
            </div>
          </div>
        )}

        {/* USERS & ROLES TAB — OWNER-only account & role management */}
        {activeTab === "users" && (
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
                {usersLoading
                  ? t("settings.owner.users.loading")
                  : t("settings.owner.users.reload")}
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
                  const isSelf = u.id === authUser?.id;
                  const readOnly = u.locked || isSelf;
                  return (
                    <div
                      key={u.id}
                      className="p-4 flex items-center gap-4 flex-wrap"
                    >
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
                          onChange={(e) =>
                            changeUserRole(u, e.target.value as AdminRole)
                          }
                          className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50"
                        >
                          <option value="USER">
                            {t("settings.owner.users.roleUser")}
                          </option>
                          <option value="ADMIN">
                            {t("settings.owner.users.roleAdmin")}
                          </option>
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
        )}

        {/* MODELS TAB — OWNER-only model library. Downloading pulls several GB
            onto the inference box from here; tenant admins only ever see what is
            already present (Settings → Models). */}
        {activeTab === "models" && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 flex items-start justify-between gap-4 flex-wrap">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {t("settings.owner.models.title")}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {t("settings.owner.models.description")}
                </p>
                {library?.model_dir && (
                  <p className="text-xs font-mono text-gray-500 dark:text-gray-400 mt-1 break-all">
                    {library.model_dir}
                  </p>
                )}
              </div>
              <button
                onClick={loadLibrary}
                disabled={libraryLoading}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
              >
                {t("settings.owner.models.reload")}
              </button>
            </div>

            {libraryError ? (
              <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 text-sm text-red-600 dark:text-red-400 break-words">
                {libraryError}
              </div>
            ) : libraryLoading && !library ? (
              <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 text-sm text-gray-500 dark:text-gray-400">
                {t("settings.owner.models.loading")}
              </div>
            ) : (library?.models.length ?? 0) === 0 ? (
              <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 text-sm text-gray-500 dark:text-gray-400">
                {t("settings.owner.models.empty")}
              </div>
            ) : (
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700">
                {library!.models.map((m) => {
                  const running =
                    m.state === "running" || library?.downloading === m.key;
                  const busy = libraryBusy === m.key;
                  return (
                    <div key={m.key} className="p-4">
                      <div className="flex items-start gap-3 flex-wrap">
                        <div className="flex-1 min-w-[220px]">
                          <p className="text-sm font-medium text-gray-900 dark:text-white flex items-center gap-2 flex-wrap">
                            {m.key}
                            <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                              {kindLabel(m.kind)}
                            </span>
                            <span
                              className={`text-xs px-2 py-0.5 rounded-full ${
                                m.present
                                  ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                                  : "bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400"
                              }`}
                            >
                              {m.present
                                ? t("settings.owner.models.present")
                                : t("settings.owner.models.missing")}
                            </span>
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            {m.label}
                            {m.alias ? ` · ${m.alias}` : ""}
                          </p>
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                            {formatBytes(m.bytes_present)} / {formatBytes(m.bytes_expected)}
                            {m.vram ? ` · ${m.vram}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {!m.present && !running && (
                            <button
                              onClick={() => startDownload(m.key)}
                              disabled={busy || !!library?.downloading}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {t("settings.owner.models.download")}
                            </button>
                          )}
                          {m.present && !running && (
                            <button
                              onClick={() => confirmEvict(m)}
                              disabled={busy || !!library?.downloading}
                              className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 text-sm font-medium hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {t("settings.owner.models.evict")}
                            </button>
                          )}
                        </div>
                      </div>
                      {running && (
                        <div className="mt-3">
                          <div className="h-1.5 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                            <div
                              className="h-full bg-red-500 transition-all duration-500"
                              style={{ width: `${Math.max(2, m.pct)}%` }}
                            />
                          </div>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            {t("settings.owner.models.downloading")} · {m.pct}%
                          </p>
                        </div>
                      )}
                      {m.state === "failed" && (
                        <p className="text-xs text-red-600 dark:text-red-400 mt-2 break-words">
                          {t("settings.owner.models.failed")}
                          {m.error ? `: ${m.error}` : ""}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </motion.div>

      {/* Save Button */}
      {editingSystem && (
        <motion.button
          onClick={handleSave}
          disabled={saving}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? "Saving..." : "Save Changes"}
        </motion.button>
      )}
    </div>
  );
}

