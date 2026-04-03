/**
 * What the owner page shows instead of the tabs.
 *
 * Two absences, two meanings: not an owner is a refusal that will not
 * change by waiting, and settings not loaded yet is a wait that will end.
 * Collapsing them into one blank pane hid which one was happening.
 */

"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";

export function OwnerAccessNotice() {
  const { t } = useLocalization();
  return (
    <div className="flex flex-col items-center justify-center h-full gap-4">
      <div className="text-6xl">🔐</div>
      <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
        {t("settings.owner.accessRequired")}
      </h3>
      <p className="text-gray-600 dark:text-gray-400">{t("settings.owner.accessRequiredDesc")}</p>
    </div>
  );
}

export function OwnerLoadingNotice() {
  const { t } = useLocalization();
  return (
    <div className="flex items-center justify-center h-full text-gray-500">
      {t("settings.loadingSettings")}
    </div>
  );
}
