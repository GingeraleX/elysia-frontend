"use client";

import React from "react";
import { FaDatabase, FaCloud, FaServer } from "react-icons/fa";
import { BsDatabaseFillAdd } from "react-icons/bs";
import { SettingItem, SettingTitle, SettingToggle } from "../setting-components";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import SettingInput from "../setting-input";
import WarningCard from "../warning-card";
import { BackendConfig } from "@/domain/objects";
import SettingCheckbox from "../setting-checkbox";
import { useLocalization } from "@/contexts/localization-context";
import { CONFIG_SECTION_META } from "../sections-meta";

interface WeaviateSectionProps {
  currentUserConfig: BackendConfig | null;
  weaviateIssues: string[];
  wcdUrlValid: boolean;
  wcdApiKeyValid: boolean;
  customWeaviateHttpHostValid: boolean;
  customWeaviateGrpcHostValid: boolean;
  onUpdateSettings: (
    keyOrUpdates: string | Record<string, unknown>,

    value?: unknown,
  ) => void;
}

/**
 * Component for configuring Weaviate cluster settings
 * Handles the cluster URL, its API key and the local/custom endpoints
 */
export default function WeaviateSection({
  currentUserConfig,
  weaviateIssues,
  wcdUrlValid,
  wcdApiKeyValid,
  customWeaviateHttpHostValid,
  customWeaviateGrpcHostValid,
  onUpdateSettings,
}: WeaviateSectionProps) {
  const isLocal = currentUserConfig?.settings.WEAVIATE_IS_LOCAL as boolean;
  const isCustom = currentUserConfig?.settings.WEAVIATE_IS_CUSTOM as boolean;
  const { t } = useLocalization();

  return (
    <Panel>
      <PanelHeader
        icon={CONFIG_SECTION_META.weaviate.icon}
        iconClassName={CONFIG_SECTION_META.weaviate.iconClassName}
        title={t(CONFIG_SECTION_META.weaviate.labelKey)}
        action={{
          icon: <BsDatabaseFillAdd />,
          label: t("settings.weaviate.createCluster"),
          onClick: () => {
            window.open("https://console.weaviate.cloud/", "_blank");
          },
        }}
      />

      {/* Warning Card for Weaviate Issues */}
      {weaviateIssues.length > 0 && (
        <WarningCard title={t("settings.weaviate.configRequired")} issues={weaviateIssues} />
      )}

      <PanelBody>
        <SettingItem>
          <SettingTitle
            title={t("settings.weaviate.clusterType")}
            description={t("settings.weaviate.clusterTypeDesc")}
          />
          <SettingToggle
            value={isLocal ? "Local" : isCustom ? "Custom" : "Cloud"}
            onChange={(value) => {
              const updates: Record<string, unknown> = {
                WEAVIATE_IS_LOCAL: value === "Local",
                WEAVIATE_IS_CUSTOM: value === "Custom",
              };

              // Auto-populate URL when switching to local if it's empty
              if (
                value === "Local" &&
                (!currentUserConfig?.settings?.WCD_URL ||
                  currentUserConfig.settings.WCD_URL.trim() === "")
              ) {
                updates.WCD_URL = "http://localhost";
              }

              onUpdateSettings(updates);
            }}
            values={["Cloud", "Local", "Custom"]}
            labels={[
              t("settings.weaviate.cloud"),
              t("settings.weaviate.local"),
              t("settings.weaviate.custom"),
            ]}
            icons={[
              <FaCloud key="cloud" />,
              <FaServer key="server" />,
              <FaDatabase key="custom" />,
            ]}
          />
        </SettingItem>
        {!isCustom && (
          <SettingItem>
            <SettingTitle
              title={t("settings.weaviate.url")}
              description={t("settings.weaviate.urlDesc")}
            />
            <SettingInput
              isProtected={false}
              value={currentUserConfig?.settings.WCD_URL || ""}
              onChange={(value) => {
                onUpdateSettings("WCD_URL", value);
              }}
              isInvalid={!wcdUrlValid}
            />
          </SettingItem>
        )}
        {isLocal && (
          <>
            <SettingItem>
              <SettingTitle
                title={t("settings.weaviate.grpcPort")}
                description={t("settings.weaviate.grpcPortDesc")}
              />
              <SettingInput
                isProtected={false}
                value={currentUserConfig?.settings.LOCAL_WEAVIATE_GRPC_PORT || 0}
                onChange={(value) => {
                  onUpdateSettings("LOCAL_WEAVIATE_GRPC_PORT", value);
                }}
                disabled={!isLocal}
              />
            </SettingItem>
            <SettingItem>
              <SettingTitle
                title={t("settings.weaviate.port")}
                description={t("settings.weaviate.portDesc")}
              />
              <SettingInput
                isProtected={false}
                value={currentUserConfig?.settings.LOCAL_WEAVIATE_PORT || 0}
                onChange={(value) => {
                  onUpdateSettings("LOCAL_WEAVIATE_PORT", value);
                }}
                disabled={!isLocal}
              />
            </SettingItem>
          </>
        )}

        {isCustom && (
          <>
            <SettingItem>
              <SettingTitle
                title={t("settings.weaviate.httpHost")}
                description={t("settings.weaviate.httpHostDesc")}
              />
              <SettingInput
                isProtected={false}
                value={(currentUserConfig?.settings.CUSTOM_HTTP_HOST as string) || ""}
                onChange={(value) => {
                  onUpdateSettings("CUSTOM_HTTP_HOST", value);
                }}
                disabled={!isCustom}
                isInvalid={!customWeaviateHttpHostValid}
              />
            </SettingItem>
            <SettingItem>
              <SettingTitle
                title={t("settings.weaviate.httpPort")}
                description={t("settings.weaviate.httpPortDesc")}
              />
              <SettingInput
                isProtected={false}
                value={(currentUserConfig?.settings.CUSTOM_HTTP_PORT as number) || 80}
                onChange={(value) => {
                  onUpdateSettings("CUSTOM_HTTP_PORT", value);
                }}
                disabled={!isCustom}
              />
            </SettingItem>
            <SettingItem>
              <SettingTitle
                title={t("settings.weaviate.httpSecure")}
                description={t("settings.weaviate.httpSecureDesc")}
              />
              <SettingCheckbox
                value={(currentUserConfig?.settings.CUSTOM_HTTP_SECURE as boolean) || false}
                onChange={(value) => {
                  onUpdateSettings("CUSTOM_HTTP_SECURE", value);
                }}
              />
            </SettingItem>
            <SettingItem>
              <SettingTitle
                title={t("settings.weaviate.grpcHost")}
                description={t("settings.weaviate.grpcHostDesc")}
              />
              <SettingInput
                isProtected={false}
                value={(currentUserConfig?.settings.CUSTOM_GRPC_HOST as string) || ""}
                onChange={(value) => {
                  onUpdateSettings("CUSTOM_GRPC_HOST", value);
                }}
                disabled={!isCustom}
                isInvalid={!customWeaviateGrpcHostValid}
              />
            </SettingItem>
            <SettingItem>
              <SettingTitle
                title={t("settings.weaviate.grpcPort")}
                description={t("settings.weaviate.grpcPortCustomDesc")}
              />
              <SettingInput
                isProtected={false}
                value={(currentUserConfig?.settings.CUSTOM_GRPC_PORT as number) || 50051}
                onChange={(value) => {
                  onUpdateSettings("CUSTOM_GRPC_PORT", value);
                }}
                disabled={!isCustom}
              />
            </SettingItem>
            <SettingItem>
              <SettingTitle
                title={t("settings.weaviate.grpcSecure")}
                description={t("settings.weaviate.grpcSecureDesc")}
              />
              <SettingCheckbox
                value={(currentUserConfig?.settings.CUSTOM_GRPC_SECURE as boolean) || false}
                onChange={(value) => {
                  onUpdateSettings("CUSTOM_GRPC_SECURE", value);
                }}
              />
            </SettingItem>
          </>
        )}

        <SettingItem>
          <SettingTitle
            title={t("settings.weaviate.apiKey")}
            description={
              isLocal
                ? t("settings.weaviate.apiKeyDescLocal")
                : isCustom
                  ? t("settings.weaviate.apiKeyDescCustom")
                  : t("settings.weaviate.apiKeyDesc")
            }
          />
          <SettingInput
            isProtected={true}
            value={currentUserConfig?.settings.WCD_API_KEY || ""}
            onChange={(value) => {
              onUpdateSettings("WCD_API_KEY", value);
            }}
            isInvalid={!isLocal && !isCustom && !wcdApiKeyValid}
          />
        </SettingItem>
      </PanelBody>
    </Panel>
  );
}
