/**
 * System tab: identity and versioning, plus the maintenance switch.
 *
 * The edit affordances live here rather than in the shell because they act on
 * this tab's own draft; the shell only owns whether a save is in flight.
 */

"use client";

import { MdEdit, MdSave, MdClose } from "react-icons/md";

import type { OwnerSettings } from "@/app/types/settings";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { editEnvironment, editFlag, editText } from "./form";

interface SystemTabProps {
  settings: OwnerSettings;
  formData: Partial<OwnerSettings>;
  setFormData: (next: Partial<OwnerSettings>) => void;
  editingSystem: boolean;
  setEditingSystem: (editing: boolean) => void;
  saving: boolean;
  onSave: () => void;
}

export default function SystemTab({
  settings,
  formData,
  setFormData,
  editingSystem,
  setEditingSystem,
  saving,
  onSave,
}: SystemTabProps) {
  const { t } = useLocalization();
  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            {t("settings.owner.system.title")}
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {t("settings.owner.system.description")}
          </p>
        </div>
        <button
          onClick={() => {
            if (editingSystem) {
              onSave();
            } else {
              setEditingSystem(true);
            }
          }}
          disabled={saving}
          className="p-2 rounded-lg hover:bg-red-100 dark:hover:bg-red-800 transition-colors text-red-600 dark:text-red-400 disabled:opacity-50"
        >
          {editingSystem ? <MdSave size={24} /> : <MdEdit size={24} />}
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
            {t("settings.owner.system.name")}
          </p>
          <p className="text-lg font-semibold text-red-900 dark:text-red-200">
            {settings.systemName}
          </p>
        </div>
        <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
          <p className="text-xs text-red-600 dark:text-red-400">
            {t("settings.owner.system.version")}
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
              {t("settings.owner.system.name")}
            </span>
            <input
              type="text"
              value={formData.systemName || ""}
              onChange={(e) => setFormData(editText(formData, "systemName", e.target.value))}
              className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              {t("settings.owner.system.systemVersion")}
            </span>
            <input
              type="text"
              value={formData.systemVersion || ""}
              onChange={(e) => setFormData(editText(formData, "systemVersion", e.target.value))}
              className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              {t("settings.owner.system.environment")}
            </span>
            <select
              value={formData.environment || "production"}
              onChange={(e) => setFormData(editEnvironment(formData, e.target.value))}
              className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              <option value="development">{t("settings.owner.environment.development")}</option>
              <option value="staging">{t("settings.owner.environment.staging")}</option>
              <option value="production">{t("settings.owner.environment.production")}</option>
            </select>
          </label>
        </div>
      )}

      {/* Maintenance Mode */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
        <label className="flex items-center justify-between mb-4">
          <div>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              {t("settings.owner.maintenance.title")}
            </span>
            {settings.maintenanceMode && (
              <div className="mt-2 inline-block px-3 py-1 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 rounded text-xs font-medium">
                {t("settings.owner.maintenance.active")}
              </div>
            )}
          </div>
          <input
            type="checkbox"
            checked={formData.maintenanceMode || false}
            onChange={(e) => setFormData(editFlag(formData, "maintenanceMode", e.target.checked))}
            className="w-5 h-5 rounded cursor-pointer"
          />
        </label>
        {formData.maintenanceMode && (
          <input
            type="text"
            value={formData.maintenanceMessage || ""}
            onChange={(e) => setFormData(editText(formData, "maintenanceMessage", e.target.value))}
            placeholder={t("settings.owner.maintenance.placeholder")}
            className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        )}
      </div>
    </div>
  );
}
