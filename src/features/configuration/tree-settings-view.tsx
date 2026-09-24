"use client";

import { motion } from "framer-motion";
import { TbArrowBackUp } from "react-icons/tb";
import { useLocalization } from "@/contexts/localization-context";
import { LoadingIndicator } from "@/components/loading/loading-indicator";

// Custom hooks
import { useTreeConfigState } from "./hooks/use-tree-config-state";

// Components
import AgentSection from "./sections/agent-section";
import DataSourceSection from "./sections/data-source-section";
import TreeConfigActions from "./tree-config-actions";

/**
 * TreeSettingsView - configuration for a single conversation.
 *
 * Two things live here, in the order they affect an answer: which sources the
 * conversation may read, then how the agent behaves. Whatever is saved here
 * overrides the agent configuration from Settings for this conversation only.
 * Models, API keys and connection settings are not part of this view: they
 * always come from Settings.
 *
 * Data sources belong here rather than in the composer because the selection is
 * saved with the conversation — it is state, not an input mode, and it outlives
 * whatever is typed next.
 */
export default function TreeSettingsView({
  user_id,
  conversation_id,
  selectChat,
}: {
  user_id: string | null | undefined;
  conversation_id: string | null | undefined;
  selectChat: () => void;
}) {
  const {
    currentConfig,
    changedConfig,
    overridden,
    loading,
    saving,
    handleSaveConfig,
    resetConfig,
    cancelConfig,
    updateFields,
    updateSettings,
  } = useTreeConfigState(user_id, conversation_id);

  const { t } = useLocalization();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full w-full">
        <LoadingIndicator label={t("chat.loadingChatConfig")} />
      </div>
    );
  }

  if (!currentConfig) {
    return (
      <div className="flex flex-col items-center justify-center h-full w-full gap-4">
        <p className="text-secondary">{t("chat.noChatConfigFound")}</p>
        <button
          onClick={selectChat}
          className="flex items-center gap-2 px-4 py-2 border border-foreground_alt rounded-md hover:bg-foreground_alt/10 transition-colors"
        >
          <TbArrowBackUp size={16} />
          {t("general.back")}
        </button>
      </div>
    );
  }

  return (
    // h-full, not h-screen: this renders inside <main>, which already sits
    // under a 56px mobile header and carries page padding. A 100vh child here
    // overflowed its own centred parent, which clipped the action row off the
    // top where no scroll could reach it.
    <div className="flex flex-col w-full h-full items-center justify-center">
      <div className="flex flex-col gap-4 w-full md:w-[80vw] lg:w-[60vw] min-h-0 h-full fade-in">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="md:flex-row flex-col flex items-center justify-between gap-4 w-full pt-2 sm:pt-4 px-2 sm:px-4 lg:px-0"
        >
          <TreeConfigActions
            changedConfig={changedConfig}
            saving={saving}
            overridden={overridden}
            onSaveConfig={handleSaveConfig}
            onCancelConfig={cancelConfig}
            onResetConfig={resetConfig}
            onBack={selectChat}
          />
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="w-full text-xs text-secondary px-2 sm:px-4 lg:px-0"
        >
          {t("chat.chatConfigHint")}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut", delay: 0.1 }}
          className="flex flex-col gap-6 min-h-0 flex-1 overflow-y-auto pb-8 w-full px-2 sm:px-4 lg:px-0 fade-in"
        >
          <DataSourceSection conversation_id={conversation_id || ""} />

          <AgentSection
            currentUserConfig={currentConfig}
            onUpdateFields={updateFields}
            onUpdateSettings={updateSettings}
            title={t("chat.agentConfiguration")}
            showDocumentation={false}
            showTenantToggles={false}
          />
        </motion.div>
      </div>
    </div>
  );
}
