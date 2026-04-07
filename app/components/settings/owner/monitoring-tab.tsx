/**
 * Monitoring tab: the switches that decide whether anyone hears about a fault.
 *
 * The alert address is only offered while alerting is on — an address that is
 * collected but never used reads as a promise the system does not keep.
 */

"use client";

import type { OwnerSettings } from "@/app/types/settings";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { editFlag, editLoggingLevel, editText } from "./form";

interface MonitoringTabProps {
  formData: Partial<OwnerSettings>;
  setFormData: (next: Partial<OwnerSettings>) => void;
}

export default function MonitoringTab({ formData, setFormData }: MonitoringTabProps) {
  const { t } = useLocalization();
  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={formData.monitoringEnabled || false}
            onChange={(e) => setFormData(editFlag(formData, "monitoringEnabled", e.target.checked))}
            className="w-5 h-5 rounded cursor-pointer"
          />
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("settings.owner.enableMonitoring")}
          </span>
        </label>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
        <label className="block">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("settings.owner.loggingLevel")}
          </span>
          <select
            value={formData.loggingLevel || "info"}
            onChange={(e) => setFormData(editLoggingLevel(formData, e.target.value))}
            className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="debug">{t("settings.owner.logLevels.debug")}</option>
            <option value="info">{t("settings.owner.logLevels.info")}</option>
            <option value="warn">{t("settings.owner.logLevels.warn")}</option>
            <option value="error">{t("settings.owner.logLevels.error")}</option>
          </select>
        </label>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={formData.alertingEnabled || false}
            onChange={(e) => setFormData(editFlag(formData, "alertingEnabled", e.target.checked))}
            className="w-5 h-5 rounded cursor-pointer"
          />
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("settings.owner.enableAlerting")}
          </span>
        </label>
        {formData.alertingEnabled && (
          <input
            type="email"
            value={formData.alertEmail || ""}
            onChange={(e) => setFormData(editText(formData, "alertEmail", e.target.value))}
            placeholder="alerts@example.com"
            className="mt-4 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        )}
      </div>
    </div>
  );
}
