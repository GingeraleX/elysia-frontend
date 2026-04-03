/**
 * Scaling tab: the ceilings the backend enforces.
 *
 * All four are counts of requests or accounts, so the inputs are numeric and an
 * emptied field has to read as 0 rather than as NaN.
 */

"use client";

import type { OwnerSettings } from "@/app/types/settings";

interface ScalingTabProps {
  formData: Partial<OwnerSettings>;
  setFormData: (next: Partial<OwnerSettings>) => void;
}

export default function ScalingTab({ formData, setFormData }: ScalingTabProps) {
  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
        <label className="block">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Max Tenants</span>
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
  );
}
