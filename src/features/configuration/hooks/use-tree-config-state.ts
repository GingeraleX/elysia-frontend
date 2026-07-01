import { useState, useEffect, useContext, useCallback } from "react";
import { BackendConfig } from "@/domain/objects";
import { isEqual } from "lodash";
import { getTreeConfig } from "@/lib/api/get-tree-config";
import { saveTreeConfig } from "@/lib/api/save-tree-config";
import { newTreeConfig } from "@/lib/api/new-tree-config";
import { ToastContext } from "@/contexts/toast-context";
import { useLocalization } from "@/contexts/localization-context";
import { settingsPatch } from "../utils/config-utils";

/**
 * Custom hook for managing the conversation-level agent configuration.
 *
 * The configuration saved here is an override of the agent configuration in
 * Settings, and it applies to this conversation only. Models, API keys and
 * connection settings are never sent: they stay owned by Settings.
 */
export function useTreeConfigState(
  user_id: string | null | undefined,
  conversation_id: string | null | undefined,
) {
  const { showErrorToast, showSuccessToast } = useContext(ToastContext);
  const { t } = useLocalization();

  const [originalConfig, setOriginalConfig] = useState<BackendConfig | null>(null);
  const [currentConfig, setCurrentConfig] = useState<BackendConfig | null>(null);
  const [changedConfig, setChangedConfig] = useState<boolean>(false);
  const [overridden, setOverridden] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  // Fetch the conversation config from API. The backend creates the tree on
  // demand, so this also works for guests and for unused conversations.
  const fetchTreeConfig = useCallback(async () => {
    if (!user_id || !conversation_id) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const data = await getTreeConfig(user_id, conversation_id);
      if (data.config) {
        setOriginalConfig(data.config);
        setCurrentConfig({ ...data.config });
        setOverridden(data.overridden === true);
        setChangedConfig(false);
      } else {
        showErrorToast(t("chat.failedToLoadConfig"), data.error ?? undefined);
      }
    } catch (error) {
      console.error("Failed to fetch tree config:", error);
      showErrorToast(
        t("chat.failedToLoadConfig"),
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setLoading(false);
    }
  }, [user_id, conversation_id, showErrorToast, t]);

  // Save the agent configuration as an override for this conversation
  const handleSaveConfig = async () => {
    if (!currentConfig || saving) return;

    setSaving(true);
    const data = await saveTreeConfig(user_id, conversation_id, {
      style: currentConfig.style,
      agent_description: currentConfig.agent_description,
      end_goal: currentConfig.end_goal,
      branch_initialisation: currentConfig.branch_initialisation,
      settings: { CROSS_SESSION_RECALL: currentConfig.settings.CROSS_SESSION_RECALL ?? false },
    });

    if (data.error || !data.config) {
      showErrorToast(t("chat.failedToSaveConfig"), data.error ?? undefined);
      setSaving(false);
      return;
    }

    setOriginalConfig({ ...data.config });
    setCurrentConfig({ ...data.config });
    setOverridden(data.overridden === true);
    setChangedConfig(false);
    showSuccessToast(t("chat.chatConfigSaved"), t("chat.chatConfigSavedDescription"));
    setSaving(false);
  };

  // Drop the override: the conversation inherits the agent configuration and the
  // models from Settings again
  const resetConfig = async () => {
    if (!user_id || !conversation_id || saving) return;

    setSaving(true);
    const data = await newTreeConfig(user_id, conversation_id);

    if (data.error || !data.config) {
      showErrorToast(t("chat.failedToSaveConfig"), data.error ?? undefined);
      setSaving(false);
      return;
    }

    setOriginalConfig({ ...data.config });
    setCurrentConfig({ ...data.config });
    setOverridden(false);
    setChangedConfig(false);
    showSuccessToast(t("chat.chatConfigReset"), t("chat.chatConfigResetDescription"));
    setSaving(false);
  };

  // Cancel changes and revert to what the conversation is using
  const cancelConfig = () => {
    if (originalConfig) {
      setCurrentConfig({ ...originalConfig });
      setChangedConfig(false);
    }
  };

  // Update general config fields

  const updateFields = (key: string, value: unknown) => {
    if (currentConfig) {
      setCurrentConfig({
        ...currentConfig,
        [key]: value,
      });
    }
  };

  // Update the settings this conversation owns. The tenant's capabilities are
  // not editable here: the panel shows only the ones a conversation may scope.
  const updateSettings = (
    keyOrUpdates: string | Record<string, unknown>,
    value?: unknown,
  ) => {
    if (currentConfig) {
      setCurrentConfig({
        ...currentConfig,
        settings: {
          ...currentConfig.settings,
          ...settingsPatch(keyOrUpdates, value),
        },
      });
    }
  };

  // Effect to fetch config when dependencies change
  useEffect(() => {
    fetchTreeConfig();
  }, [fetchTreeConfig]);

  // Effect to track changes
  useEffect(() => {
    if (currentConfig && originalConfig) {
      const configsMatch = isEqual(currentConfig, originalConfig);
      setChangedConfig(!configsMatch);
    }
  }, [currentConfig, originalConfig]);

  return {
    // State
    originalConfig,
    currentConfig,
    changedConfig,
    overridden,
    loading,
    saving,

    // Actions
    handleSaveConfig,
    resetConfig,
    cancelConfig,
    updateFields,
    updateSettings,
    fetchTreeConfig,

    // State setters (for complex updates)
    setCurrentConfig,
  };
}
