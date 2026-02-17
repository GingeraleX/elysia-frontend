"use client";

import React from "react";
import { FaDatabase, FaCloud, FaServer } from "react-icons/fa";
import { BsDatabaseFillAdd } from "react-icons/bs";
import {
  SettingCard,
  SettingHeader,
  SettingGroup,
  SettingItem,
  SettingTitle,
  SettingToggle,
} from "../setting-components";
import SettingInput from "../setting-input";
import WarningCard from "../warning-card";
import { BackendConfig, FrontendConfig } from "@/app/types/objects";
import SettingCheckbox from "../setting-checkbox";
import { useLocalization } from "@/app/components/contexts/localization-context";

interface WeaviateSectionProps {
  currentUserConfig: BackendConfig | null;
  currentFrontendConfig: FrontendConfig | null;
  weaviateIssues: string[];
  wcdUrlValid: boolean;
  wcdApiKeyValid: boolean;
  customWeaviateHttpHostValid: boolean;
  customWeaviateGrpcHostValid: boolean;
  onUpdateSettings: (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    keyOrUpdates: string | Record<string, any>,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    value?: any
  ) => void;
  onUpdateFrontend: (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    keyOrUpdates: string | Record<string, any>,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    value?: any
  ) => void;
}

/**
 * Component for configuring Weaviate cluster settings
 * Handles URL, API key, and timeout configurations
 */
export default function WeaviateSection({
  currentUserConfig,
  currentFrontendConfig,
  weaviateIssues,
  wcdUrlValid,
  wcdApiKeyValid,
  customWeaviateHttpHostValid,
  customWeaviateGrpcHostValid,
  onUpdateSettings,
  onUpdateFrontend,
}: WeaviateSectionProps) {
  const isLocal = currentUserConfig?.settings.WEAVIATE_IS_LOCAL as boolean;
  const isCustom = currentUserConfig?.settings.WEAVIATE_IS_CUSTOM as boolean;
  const { t } = useLocalization();

  return (
    <SettingCard>
      <SettingHeader
        icon={<FaDatabase />}
        className="bg-accent"
        header={t("settings.weaviate.title")}
        buttonIcon={<BsDatabaseFillAdd />}
        buttonText={t("settings.weaviate.createCluster")}
        onClick={() => {
          window.open("https://console.weaviate.cloud/", "_blank");
        }}
      />

      {/* Warning Card for Weaviate Issues */}
      {weaviateIssues.length > 0 && (
        <WarningCard
          title={t("settings.weaviate.configRequired")}
          issues={weaviateIssues}
        />
      )}

      <SettingGroup>
        <SettingItem>
          <SettingTitle
            title={t("settings.weaviate.clusterType")}
            description={t("settings.weaviate.clusterTypeDesc")}
          />
          <SettingToggle
            value={isLocal ? "Local" : isCustom ? "Custom" : "Cloud"}
            onChange={(value) => {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const updates: Record<string, any> = {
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
            labels={[t("settings.weaviate.cloud"), t("settings.weaviate.local"), t("settings.weaviate.custom")]}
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
                value={
                  currentUserConfig?.settings.LOCAL_WEAVIATE_GRPC_PORT || 0
                }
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
                value={
                  (currentUserConfig?.settings.CUSTOM_HTTP_HOST as string) || ""
                }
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
                value={
                  (currentUserConfig?.settings.CUSTOM_HTTP_PORT as number) || 80
                }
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
                value={
                  (currentUserConfig?.settings.CUSTOM_HTTP_SECURE as boolean) ||
                  false
                }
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
                value={
                  (currentUserConfig?.settings.CUSTOM_GRPC_HOST as string) || ""
                }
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
                value={
                  (currentUserConfig?.settings.CUSTOM_GRPC_PORT as number) ||
                  50051
                }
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
                value={
                  (currentUserConfig?.settings.CUSTOM_GRPC_SECURE as boolean) ||
                  false
                }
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

        <SettingItem>
          <SettingTitle
            title={t("settings.weaviate.treeTimeout")}
            description={t("settings.weaviate.treeTimeoutDesc")}
          />
          <SettingInput
            isProtected={false}
            value={currentFrontendConfig?.tree_timeout || 0}
            onChange={(value) => {
              onUpdateFrontend("tree_timeout", value);
            }}
          />
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={t("settings.weaviate.clientTimeout")}
            description={t("settings.weaviate.clientTimeoutDesc")}
          />
          <SettingInput
            isProtected={false}
            value={currentFrontendConfig?.client_timeout || 0}
            onChange={(value) => {
              onUpdateFrontend("client_timeout", value);
            }}
          />
        </SettingItem>
      </SettingGroup>
    </SettingCard>
  );
}
