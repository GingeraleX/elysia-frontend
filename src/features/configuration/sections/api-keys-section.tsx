"use client";

import React from "react";
import { IoWarning, IoAdd } from "react-icons/io5";
import { FaFileImport } from "react-icons/fa";
import { Button } from "../../../components/ui/button";
import { motion } from "framer-motion";
import { SettingItem } from "../setting-components";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import SettingKey from "../setting-key";
import { BackendConfig } from "@/domain/objects";
import { useLocalization } from "@/contexts/localization-context";
import { CONFIG_SECTION_META } from "../sections-meta";

interface ApiKeysSectionProps {
  currentUserConfig: BackendConfig | null;
  apiKeysIssues: string[];
  onAddAPIKey: () => void;
  onAddAllMissingAPIKeys: () => void;

  onUpdateAPIKeys: (key: string, newKey: string, value: string) => void;
  onRemoveAPIKey: (key: string) => void;
  onOpenEnvModal: () => void;
}

/**
 * Component for managing API keys configuration
 * Handles adding, editing, removing API keys and importing from .env files
 */
export default function ApiKeysSection({
  currentUserConfig,
  apiKeysIssues,
  onAddAPIKey,
  onAddAllMissingAPIKeys,
  onUpdateAPIKeys,
  onRemoveAPIKey,
  onOpenEnvModal,
}: ApiKeysSectionProps) {
  const { t } = useLocalization();
  return (
    <Panel>
      <PanelHeader
        icon={CONFIG_SECTION_META.apiKeys.icon}
        iconClassName={CONFIG_SECTION_META.apiKeys.iconClassName}
        title={t(CONFIG_SECTION_META.apiKeys.labelKey)}
        action={{
          icon: <FaFileImport />,
          label: t("settings.apiKeys.importEnv"),
          onClick: onOpenEnvModal,
        }}
      />

      {apiKeysIssues.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-start gap-3 p-4 border border-warning bg-warning/10 rounded-md mb-2"
        >
          <IoWarning className="text-warning flex-shrink-0 mt-0.5" size={20} />
          <div className="flex flex-col gap-3 flex-1">
            <div className="flex flex-col gap-1">
              <h3 className="text-warning font-medium">{t("settings.apiKeys.required")}</h3>
              <p className="text-sm text-secondary">{t("settings.apiKeys.requiredDescription")}</p>
              <ul className="text-sm text-secondary list-disc list-inside space-y-1">
                {apiKeysIssues.map((issue, index) => (
                  <li key={index} className="break-words">
                    {issue}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex justify-start">
              <Button
                variant="outline"
                size="sm"
                onClick={onAddAllMissingAPIKeys}
                className="bg-accent/10 text-accent hover:bg-accent/20 border-accent/30 flex items-center gap-2 w-full sm:w-auto"
              >
                <IoAdd size={16} />
                <span className="whitespace-nowrap">{t("settings.apiKeys.addMissingKeys")}</span>
              </Button>
            </div>
          </div>
        </motion.div>
      )}

      <PanelBody>
        {Object.entries(currentUserConfig?.settings.API_KEYS || {})
          .filter(([key]) => key.startsWith("new_key"))
          .map(([key, value]) => (
            <SettingItem key={key}>
              <SettingKey
                isProtected={true}
                startEditable={true}
                title={key}
                value={value || ""}
                onChange={(key, newKey, value) => onUpdateAPIKeys(key, newKey, value)}
                onRemove={() => onRemoveAPIKey(key)}
              />
            </SettingItem>
          ))}
        {Object.entries(currentUserConfig?.settings.API_KEYS || {})
          .filter(([key]) => !key.startsWith("new_key"))
          .map(([key, value]) => (
            <SettingItem key={key}>
              <SettingKey
                isProtected={true}
                startEditable={false}
                title={key}
                onRemove={() => onRemoveAPIKey(key)}
                value={value || ""}
                onChange={(key, newKey, value) => onUpdateAPIKeys(key, newKey, value)}
              />
            </SettingItem>
          ))}
        <div className="flex items-center justify-center pt-2">
          <Button
            variant="outline"
            onClick={onAddAPIKey}
            className="bg-accent/10 hover:bg-accent/20 border-accent/30 text-accent hover:text-accent-foreground flex items-center gap-2 w-full sm:w-auto"
          >
            <IoAdd size={16} />
            <span className="whitespace-nowrap">{t("settings.apiKeys.addApiKey")}</span>
          </Button>
        </div>
      </PanelBody>
    </Panel>
  );
}
