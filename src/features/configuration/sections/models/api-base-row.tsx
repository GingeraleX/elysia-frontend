"use client";

import { SettingItem, SettingTitle } from "../../setting-components";
import SettingInput from "../../setting-input";
import { useLocalization } from "@/contexts/localization-context";
import { BackendConfig, LocalEndpoint } from "@/domain/objects";
import { endpointSourceKey } from "./data/endpoint-report";

/**
 * The endpoint the models are called at — MODEL_API_BASE when cloud,
 * LOCAL_MODEL_API_BASE when offline.
 *
 * The local branch also shows the endpoint the backend actually has in force and
 * where it came from. Without that row the panel could only show what the tenant
 * typed, and a tenant whose base was empty looked exactly like a tenant whose
 * base was ignored — which is how a server environment silently took over a
 * configured account.
 */
export function ApiBaseRow({
  isCloud,
  isBigBrain,
  currentUserConfig,
  localEndpoint,
  onUpdateSettings,
}: {
  isCloud: boolean;
  isBigBrain: boolean;
  currentUserConfig: BackendConfig | null;
  /** What the backend reports as in force; absent when it reported none. */
  localEndpoint?: LocalEndpoint | null;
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
        <>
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
          {localEndpoint && (
            <SettingItem>
              <SettingTitle
                title={t("settings.models.endpointInForce")}
                description={t("settings.models.endpointInForceDescription")}
              />
              <div className="flex flex-1 flex-col gap-1 w-full sm:w-2/3">
                <code className="text-sm break-all text-primary">{localEndpoint.base}</code>
                <span className="text-xs text-secondary">
                  {t(endpointSourceKey(localEndpoint.source))}
                </span>
              </div>
            </SettingItem>
          )}
        </>
      )}
    </>
  );
}
