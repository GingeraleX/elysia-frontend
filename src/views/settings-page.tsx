"use client";

import React, { useContext, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { getModels } from "@/lib/api/get-models";
import { SessionContext } from "../contexts/session-context";
import { ModelProvider } from "../domain/objects";
import { useAuth } from "../contexts/auth-context";
import { useMode } from "../contexts/mode-context";
import { GuestReadOnlyCurtain } from "@/components/guest-read-only-curtain";

// Custom hooks
import { useConfigState } from "../features/configuration/hooks/use-config-state";
import { useConfigValidation } from "../features/configuration/hooks/use-config-validation";
import { useApiKeyManagement } from "../features/configuration/hooks/use-api-key-management";
import { useSectionRail } from "../features/configuration/hooks/use-section-rail";

// Components
import ConfigSidebar, { DesktopConfigSidebar } from "../features/configuration/config-sidebar";
import ConfigNameEditor from "../features/configuration/config-name-editor";
import ConfigActions from "../features/configuration/config-actions";
import ConfigSectionRail, { type RailSection } from "../features/configuration/config-section-rail";
import {
  CONFIG_SECTION_IDS,
  CONFIG_SECTION_META,
  sectionElementId,
  type ConfigSectionId,
} from "../features/configuration/sections-meta";
import WeaviateSection from "../features/configuration/sections/weaviate-section";
import StorageSection from "../features/configuration/sections/storage-section";
import AgentSection from "../features/configuration/sections/agent-section";
import ModelsSection from "../features/configuration/sections/models-section";
import ApiKeysSection from "../features/configuration/sections/api-keys-section";
import PresetsSection from "../features/configuration/sections/presets-section";
import IntegrationsSection from "../features/settings/owner/integrations-section";
import DeploymentSection from "../features/settings/owner/deployment-section";
import EnvImportModal from "../features/configuration/env-import-modal";
import { LoadingIndicator } from "@/components/loading/loading-indicator";

// Utilities
import {
  shouldHighlightUseSameCluster,
  copyWeaviateValuesToStorage,
} from "../features/configuration/utils/config-utils";
import { ToastContext } from "../contexts/toast-context";
import { useLocalization } from "../contexts/localization-context";

/**
 * The configuration editor: one saved stack, then the settings that save alone.
 *
 * This component orchestrates the whole interface — the stack picker (sidebar on
 * the desktop, dropdown on mobile), the name editor, save/cancel/delete, the
 * panels and the environment-file import. The panels stay stacked on one scroll
 * rather than becoming subpages, because a configuration is read as a whole; the
 * rail above them is what makes a long scroll navigable, and it carries each
 * panel's outstanding-issue count so the owner can see what still needs them
 * without scrolling to find out.
 *
 * ERP/CRM and Deployment are the last two panels rather than subpages of their
 * own: an owner setting up an installation reads them in the same pass as the
 * stack. They keep their own Save, because they write different records — the
 * boundary above them and the rule in the rail both say so.
 *
 * State and validation live in the hooks; the panels are focused components.
 *
 * `inspecting` is true when an OWNER is editing another tenancy through the
 * isolated `TenantConfigProvider`. The stack panels read the scoped session and
 * save the target's record; the separately-saving panels and the deployment-wide
 * GPU controls are hidden, because those still belong to the caller.
 */
export default function ConfigurationEditor({ inspecting = false }: { inspecting?: boolean }) {
  const {
    id,
    userConfig,
    configIDs,
    updateConfig,
    handleCreateConfig,
    getConfigIDs,
    handleLoadConfig,
    handleDeleteConfig,
    loadingConfig,
    loadingConfigs,
    savingConfig,
    updateUnsavedChanges,
  } = useContext(SessionContext);

  const { isGuest } = useAuth();
  const { t } = useLocalization();
  // The tenant's mode and the sidebar's switch travel together: a save that
  // changed one has to be read back before the sidebar can show the other.
  const { refresh: refreshModeStatus } = useMode();

  // Configuration state management
  const {
    currentUserConfig,
    currentFrontendConfig,
    changedConfig,
    matchingConfig,
    editName,
    isNewConfig,
    isDefaultConfig,
    nameExists,
    nameIsEmpty,
    setCurrentUserConfig,
    setCurrentFrontendConfig,
    setChangedConfig,
    setEditName,
    updateFields,
    updateFrontendFields,
    updateSettingsFields,
    cancelConfig,
  } = useConfigState(userConfig, configIDs);

  const { showConfirmModal } = useContext(ToastContext);

  // Models data state
  const [modelsData, setModelsData] = useState<{
    [key: string]: ModelProvider;
  } | null>(null);
  const [loadingModels, setLoadingModels] = useState<boolean>(true);

  // Configuration validation
  const {
    currentValidation,
    getMissingApiKeys,
    getStorageIssues,
    isConfigValid,
    getWeaviateIssues,
    getModelsIssues,
    getApiKeysIssues,
  } = useConfigValidation(currentUserConfig, currentFrontendConfig, modelsData, t);

  // Read once, so the rail's count and the panel's warning card are the same
  // list rather than two calls that could disagree.
  const weaviateIssues = getWeaviateIssues();
  const modelsIssues = getModelsIssues();
  const apiKeysIssues = getApiKeysIssues();

  const { setScrollContainer, activeId, jumpTo } = useSectionRail(CONFIG_SECTION_IDS);

  // Agent and Presets have nothing to validate, so they report no status at all.
  const issueCounts: Partial<Record<ConfigSectionId, number>> = {
    weaviate: weaviateIssues.length,
    storage: getStorageIssues.length,
    models: modelsIssues.length,
    apiKeys: apiKeysIssues.length,
  };

  const railSections: RailSection[] = CONFIG_SECTION_IDS.map((id) => ({
    id,
    label: t(CONFIG_SECTION_META[id].labelKey),
    icon: CONFIG_SECTION_META[id].icon,
    iconClassName: CONFIG_SECTION_META[id].iconClassName,
    issues: issueCounts[id],
    savesSeparately: CONFIG_SECTION_META[id].savesSeparately,
  }));

  // API key management
  const { addAPIKey, addAllMissingAPIKeys, removeAPIKey, updateAPIKeys, parseEnvContent } =
    useApiKeyManagement(
      currentUserConfig,
      setCurrentUserConfig,
      setChangedConfig,
      getMissingApiKeys,
    );

  // Modal and UI state
  const [saveAsDefault, setSaveAsDefault] = useState<boolean>(true);
  const [isEnvModalOpen, setIsEnvModalOpen] = useState<boolean>(false);
  const [envContent, setEnvContent] = useState<string>("");
  const [hasLoadedDefaultConfig, setHasLoadedDefaultConfig] = useState<boolean>(false);

  // Fetch models data on component mount
  useEffect(() => {
    const fetchModels = async () => {
      try {
        setLoadingModels(true);
        const modelsPayload = await getModels();
        if (modelsPayload.error) {
          console.error("Error fetching models:", modelsPayload.error);
        } else {
          setModelsData(modelsPayload.models);
        }
      } catch (error) {
        console.error("Failed to fetch models:", error);
      } finally {
        setLoadingModels(false);
      }
    };

    fetchModels();
  }, []);

  // On first login/mount: Refresh config list and load default config (ONE TIME ONLY)
  useEffect(() => {
    if (id && !hasLoadedDefaultConfig) {
      // Refresh the config list
      getConfigIDs(id);
      setHasLoadedDefaultConfig(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Load default config when config list updates (only if just refreshed)
  useEffect(() => {
    if (id && configIDs && configIDs.length > 0 && hasLoadedDefaultConfig) {
      // Find the config marked as default
      const defaultConfig = configIDs.find((config) => config.default);

      if (defaultConfig) {
        // Load the default config
        handleLoadConfig(id, defaultConfig.config_id);
        setChangedConfig(false);
      }
      // Only do this once
      setHasLoadedDefaultConfig(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, configIDs.length]);

  // Helper function to handle saving configuration
  const handleSaveConfig = async (setDefault: boolean = false) => {
    if (currentUserConfig && currentFrontendConfig) {
      const success = await updateConfig(
        {
          backend: currentUserConfig,
          frontend: currentFrontendConfig,
        },
        setDefault,
      );
      if (success) {
        setChangedConfig(false);
        setEditName(false);
        setSaveAsDefault(false);
        // The configuration decides whether the sidebar offers the local/cloud
        // switch, so the sidebar has to hear about the save — otherwise the
        // switch the owner just turned off stays on screen until a reload.
        await refreshModeStatus();
      }
    }
  };

  // Helper function to handle config selection
  const selectConfig = (configId: string) => {
    if (id) {
      if (changedConfig) {
        showConfirmModal(
          "Unsaved Changes",
          "You have unsaved changes. Are you sure you want to load a new config?",
          () => selectConfigFunction(configId),
        );
      } else {
        selectConfigFunction(configId);
      }
    }
  };

  const selectConfigFunction = (configId: string) => {
    if (id) {
      handleLoadConfig(id, configId);
      setEditName(false);
    }
  };

  // Helper function to handle storage cluster copying
  const copyWeaviateValuesToConfigStorage = () => {
    const updatedConfig = copyWeaviateValuesToStorage(currentUserConfig, currentFrontendConfig);
    if (updatedConfig) {
      setCurrentFrontendConfig(updatedConfig);
      setChangedConfig(true);
    }
  };

  // Helper function to create a new config
  const handleCreateConfigWithUniqueName = async () => {
    if (changedConfig) {
      showConfirmModal(
        "Unsaved Changes",
        "You have unsaved changes. Are you sure you want to create a new config?",
        () => handleCreateConfigFunction(),
      );
    } else {
      handleCreateConfigFunction();
    }
  };

  const handleCreateConfigFunction = async () => {
    if (!id) return;
    await handleCreateConfig(id);
    setChangedConfig(false);
    setEditName(false);
  };

  // Helper function to handle environment file import
  const handleEnvSubmit = () => {
    if (envContent.trim()) {
      parseEnvContent(envContent);
      setEnvContent("");
      setIsEnvModalOpen(false);
    }
  };

  // Calculate helper values
  const shouldHighlight = shouldHighlightUseSameCluster(currentUserConfig, currentFrontendConfig);

  useEffect(() => {
    updateUnsavedChanges(changedConfig);
    // updateUnsavedChanges is a stable context setter; propagate only when changedConfig flips
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changedConfig]);

  return (
    <div className="relative flex flex-col w-full h-full">
      {/* Guest read-only curtain. The frost is the heavy layer — it blurs and
          dims the whole configuration so it reads as untouchable, and it also
          eats pointer events. The banner is lifted out of flow and pinned ABOVE
          the frost (z-30 over z-20) so it stays crisp: crisp text on a frosted
          curtain, rather than blurred text floating over a blurred page. */}
      {isGuest && <GuestReadOnlyCurtain />}

      <div
        className={`flex flex-col w-full gap-4 min-h-0 items-start justify-start h-full fade-in p-2 lg:p-4 ${isGuest ? "pointer-events-none select-none" : ""}`}
      >
        {/* Mobile Config Selector - Only visible on small screens */}
        <ConfigSidebar
          currentUserConfig={currentUserConfig}
          configIDs={configIDs}
          loadingConfigs={loadingConfigs}
          onCreateConfig={handleCreateConfigWithUniqueName}
          onRefreshConfigs={() => {
            if (id) {
              getConfigIDs(id);
            }
          }}
          onSelectConfig={selectConfig}
          onDeleteConfig={(configId, isCurrentConfig) => {
            if (id) {
              handleDeleteConfig(id, configId, isCurrentConfig);
            }
          }}
        />

        <div className="flex flex-row w-full gap-4 min-h-0 items-start justify-start h-full">
          {/* Desktop Sidebar */}
          <DesktopConfigSidebar
            currentUserConfig={currentUserConfig}
            configIDs={configIDs}
            loadingConfigs={loadingConfigs}
            onCreateConfig={handleCreateConfigWithUniqueName}
            onRefreshConfigs={() => {
              if (id) {
                getConfigIDs(id);
              }
            }}
            onSelectConfig={selectConfig}
            onDeleteConfig={(configId, isCurrentConfig) => {
              if (id) {
                handleDeleteConfig(id, configId, isCurrentConfig);
              }
            }}
          />

          {/* Main Content Area */}
          <div className="flex w-full lg:w-3/4 xl:w-4/5 flex-col min-h-0 h-full fade-in">
            {currentUserConfig && currentFrontendConfig && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="flex flex-col lg:flex-row items-start lg:items-end justify-between gap-4 w-full py-4 flex-shrink-0"
              >
                {/* Configuration Name Editor */}
                <ConfigNameEditor
                  currentUserConfig={currentUserConfig}
                  editName={editName}
                  nameExists={nameExists}
                  nameIsEmpty={nameIsEmpty}
                  isNewConfig={isNewConfig}
                  isDefaultConfig={isDefaultConfig}
                  loadingConfigs={loadingConfigs}
                  onNameChange={(name) => updateFields("name", name)}
                  onEditStart={() => setEditName(true)}
                  onEditEnd={() => setEditName(false)}
                />

                {/* Configuration Actions */}
                <ConfigActions
                  changedConfig={changedConfig}
                  matchingConfig={matchingConfig}
                  isNewConfig={isNewConfig}
                  isDefaultConfig={isDefaultConfig}
                  isConfigValid={isConfigValid}
                  nameExists={nameExists}
                  nameIsEmpty={nameIsEmpty}
                  loadingConfig={loadingConfig}
                  loadingConfigs={loadingConfigs}
                  savingConfig={savingConfig}
                  saveAsDefault={saveAsDefault}
                  userConfigId={userConfig?.backend?.id}
                  onSaveAsDefaultChange={setSaveAsDefault}
                  onSaveConfig={handleSaveConfig}
                  onCancelConfig={cancelConfig}
                  onDeleteConfig={() => {
                    if (id && userConfig?.backend?.id) {
                      handleDeleteConfig(id, userConfig.backend.id, true);
                    }
                  }}
                />
              </motion.div>
            )}

            {/* The rail is pinned here, outside the scroll container, so it can
                never cover the panel it points at. */}
            {userConfig ? (
              <>
                <ConfigSectionRail sections={railSections} activeId={activeId} onJump={jumpTo} />

                {/* Scrollable Configuration Sections */}
                <div
                  ref={setScrollContainer}
                  className={`flex flex-col gap-6 overflow-y-auto pt-4 pb-8 flex-1 min-h-0 fade-in transition-opacity mb-8 ${
                    loadingConfig ? "opacity-70" : "opacity-100"
                  }`}
                >
                  <div className="flex flex-col gap-2">
                    <div id={sectionElementId("weaviate")}>
                      <WeaviateSection
                        currentUserConfig={currentUserConfig}
                        weaviateIssues={weaviateIssues}
                        wcdUrlValid={currentValidation.wcd_url}
                        wcdApiKeyValid={currentValidation.wcd_api_key}
                        customWeaviateHttpHostValid={currentValidation.custom_weaviate_http_host}
                        customWeaviateGrpcHostValid={currentValidation.custom_weaviate_grpc_host}
                        onUpdateSettings={updateSettingsFields}
                      />
                    </div>

                    <div id={sectionElementId("storage")}>
                      <StorageSection
                        currentFrontendConfig={currentFrontendConfig}
                        storageIssues={getStorageIssues}
                        shouldHighlightUseSameCluster={shouldHighlight}
                        onUpdateFrontend={updateFrontendFields}
                        onCopyWeaviateValues={copyWeaviateValuesToConfigStorage}
                        customStorageHttpHostValid={currentValidation.custom_storage_http_host}
                        customStorageGrpcHostValid={currentValidation.custom_storage_grpc_host}
                      />
                    </div>

                    <div id={sectionElementId("agent")}>
                      <AgentSection
                        currentUserConfig={currentUserConfig}
                        currentFrontendConfig={currentFrontendConfig}
                        onUpdateFields={updateFields}
                        onUpdateSettings={updateSettingsFields}
                        onUpdateFrontend={updateFrontendFields}
                        isDefaultConfig={isDefaultConfig}
                      />
                    </div>

                    {/* Includes the Online/Offline mode tab switcher. */}
                    <div id={sectionElementId("models")}>
                      <ModelsSection
                        currentUserConfig={currentUserConfig}
                        localEndpoint={userConfig?.local_endpoint}
                        modelsData={modelsData}
                        loadingModels={loadingModels}
                        modelsIssues={modelsIssues}
                        missingApiKeys={getMissingApiKeys}
                        baseProviderValid={currentValidation.base_provider}
                        baseModelValid={currentValidation.base_model}
                        complexProviderValid={currentValidation.complex_provider}
                        complexModelValid={currentValidation.complex_model}
                        onUpdateSettings={updateSettingsFields}
                        onUpdateConfig={setCurrentUserConfig}
                        setChangedConfig={setChangedConfig}
                        inspecting={inspecting}
                      />
                    </div>

                    <div id={sectionElementId("apiKeys")}>
                      <ApiKeysSection
                        currentUserConfig={currentUserConfig}
                        apiKeysIssues={apiKeysIssues}
                        onAddAPIKey={addAPIKey}
                        onAddAllMissingAPIKeys={addAllMissingAPIKeys}
                        onUpdateAPIKeys={updateAPIKeys}
                        onRemoveAPIKey={removeAPIKey}
                        onOpenEnvModal={() => setIsEnvModalOpen(true)}
                      />
                    </div>

                    {/* Decision graph presets — authoring for OWNER/ADMIN; the
                        backend enforces the same rule on every write. While
                        inspecting, the panel targets the inspected tenant. */}
                    <div id={sectionElementId("presets")}>
                      <PresetsSection />
                    </div>

                    {/* Everything above is one record saved by the bar at the
                        top. These two write a record each, so the boundary says
                        it before the first of them rather than leaving an owner
                        to press the wrong Save and wonder why nothing changed. */}
                    <div className="flex flex-col gap-1 border-t border-border/50 pt-6">
                      <p className="eyebrow">{t("settings.rail.separate")}</p>
                      <p className="text-sm text-secondary">{t("settings.rail.separateHint")}</p>
                    </div>

                    <div id={sectionElementId("integrations")}>
                      <IntegrationsSection />
                    </div>

                    <div id={sectionElementId("deployment")}>
                      <DeploymentSection />
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-center h-full w-full">
                <LoadingIndicator />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Environment Import Modal */}
      <EnvImportModal
        isOpen={isEnvModalOpen}
        envContent={envContent}
        onOpenChange={setIsEnvModalOpen}
        onEnvContentChange={setEnvContent}
        onSubmit={handleEnvSubmit}
        onCancel={() => {
          setIsEnvModalOpen(false);
          setEnvContent("");
        }}
      />
    </div>
  );
}
