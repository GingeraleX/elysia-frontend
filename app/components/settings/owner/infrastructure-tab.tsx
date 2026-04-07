/**
 * Infrastructure tab: the three endpoints the deployment answers on.
 *
 * `databaseUrl` is in the settings type but deliberately not editable here: it
 * is a deployment secret, and the value on this page would be a stale copy.
 */

"use client";

import type { OwnerSettings } from "@/app/types/settings";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { editText } from "./form";

interface InfrastructureTabProps {
  formData: Partial<OwnerSettings>;
  setFormData: (next: Partial<OwnerSettings>) => void;
}

export default function InfrastructureTab({ formData, setFormData }: InfrastructureTabProps) {
  const { t } = useLocalization();
  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
        <label className="block mb-4">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("settings.owner.infrastructure.apiEndpoint")}
          </span>
          <input
            type="text"
            value={formData.apiEndpoint || ""}
            onChange={(e) => setFormData(editText(formData, "apiEndpoint", e.target.value))}
            className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        </label>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
        <label className="block mb-4">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("settings.owner.infrastructure.wsEndpoint")}
          </span>
          <input
            type="text"
            value={formData.wsEndpoint || ""}
            onChange={(e) => setFormData(editText(formData, "wsEndpoint", e.target.value))}
            className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        </label>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
        <label className="block mb-4">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("settings.owner.infrastructure.weaviateCluster")}
          </span>
          <input
            type="text"
            value={formData.weaviateCluster || ""}
            onChange={(e) => setFormData(editText(formData, "weaviateCluster", e.target.value))}
            className="mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        </label>
      </div>
    </div>
  );
}
