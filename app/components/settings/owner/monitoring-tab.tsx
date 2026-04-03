/**
 * Monitoring tab: the switches that decide whether anyone hears about a fault.
 *
 * The alert address is only offered while alerting is on — an address that is
 * collected but never used reads as a promise the system does not keep.
 */

"use client";

import type { OwnerSettings } from "@/app/types/settings";

interface MonitoringTabProps {
  formData: Partial<OwnerSettings>;
  setFormData: (next: Partial<OwnerSettings>) => void;
}

export default function MonitoringTab({ formData, setFormData }: MonitoringTabProps) {
  return (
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
            onChange={(e) => setFormData({ ...formData, alertEmail: e.target.value })}
            placeholder="alerts@example.com"
            className="mt-4 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        )}
      </div>
    </div>
  );
}
