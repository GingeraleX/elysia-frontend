"use client";

import { SettingItem, SettingTitle } from "../../setting-components";
import SettingInput from "../../setting-input";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { BackendConfig } from "@/app/types/objects";

/**
 * The endpoint the models are called at — MODEL_API_BASE when cloud,
 * LOCAL_MODEL_API_BASE when offline.
 */
export function ApiBaseRow({
  isCloud,
  isBigBrain,
  currentUserConfig,
  onUpdateSettings,
}: {
  isCloud: boolean;
  isBigBrain: boolean;
  currentUserConfig: BackendConfig | null;
  onUpdateSettings: (keyOrUpdates: string | Record<string, unknown>, value?: unknown) => void;
}) {
  const { t } = useLocalization();

  return (
    <>
      {/* ── API Base URL ── */}
      {isCloud ? (
        <SettingItem>
          <SettingTitle
            title={t("settings.models.apiBaseUrl")}
            description={t("settings.models.apiBaseUrlDescription")}
          />
          <SettingInput
            isProtected={false}
            value={currentUserConfig?.settings.MODEL_API_BASE || ""}
            onChange={(value) => onUpdateSettings("MODEL_API_BASE", value)}
          />
        </SettingItem>
      ) : (
        <div className={isBigBrain ? "opacity-40 pointer-events-none select-none" : ""}>
          <SettingItem>
            <SettingTitle
              title={t("settings.models.localApiBaseUrl")}
              description={t("settings.models.localApiBaseUrlDescription")}
            />
            <SettingInput
              isProtected={false}
              value={(currentUserConfig?.settings?.LOCAL_MODEL_API_BASE as string) || ""}
              onChange={(value) => onUpdateSettings("LOCAL_MODEL_API_BASE", value)}
            />
          </SettingItem>
        </div>
      )}
    </>
  );
}
