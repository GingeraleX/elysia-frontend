/**
 * Features tab: the two toggles and the release channel.
 *
 * A toggle here reaches every tenant, which is why the tab carries no per-user
 * override: that belongs to Settings → Preferences.
 */

"use client";

import type { OwnerSettings } from "@/app/types/settings";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { editFlag, editUpdateChannel } from "./form";

interface FeaturesTabProps {
  formData: Partial<OwnerSettings>;
  setFormData: (next: Partial<OwnerSettings>) => void;
}

export default function FeaturesTab({ formData, setFormData }: FeaturesTabProps) {
  const { t } = useLocalization();
  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
        <label className="flex items-center gap-3 mb-4">
          <input
            type="checkbox"
            checked={formData.enableNewFeatures || false}
            onChange={(e) => setFormData(editFlag(formData, "enableNewFeatures", e.target.checked))}
            className="w-5 h-5 rounded cursor-pointer"
          />
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("settings.owner.features.enableNewFeatures")}
          </span>
        </label>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
        <label className="flex items-center gap-3 mb-4">
          <input
            type="checkbox"
            checked={formData.enableAnalytics || false}
            onChange={(e) => setFormData(editFlag(formData, "enableAnalytics", e.target.checked))}
            className="w-5 h-5 rounded cursor-pointer"
          />
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("settings.owner.features.enableAnalytics")}
          </span>
        </label>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
        <label className="block mb-4">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("settings.owner.features.updateChannel")}
          </span>
          <select
            value={formData.updateChannel || "stable"}
            onChange={(e) => setFormData(editUpdateChannel(formData, e.target.value))}
            className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="stable">{t("settings.owner.channels.stable")}</option>
            <option value="beta">{t("settings.owner.channels.beta")}</option>
            <option value="dev">{t("settings.owner.channels.dev")}</option>
          </select>
        </label>
      </div>
    </div>
  );
}
