/**
 * Agent Configuration Page
 * Manages agent behavior, style, and feedback settings
 */

"use client";

import React from "react";
import { motion } from "framer-motion";
import { FaRobot } from "react-icons/fa";
import ConfigSection, { ConfigField } from "@/app/components/admin/config-section";
import { configBool, configText, sectionOf, useSystemConfig } from "@/hooks/use-system-config";
import { useLocalization } from "@/app/components/contexts/localization-context";

export default function AgentConfigPage() {
  const { sections, updateSection, saving, error, loading } = useSystemConfig();
  const { t } = useLocalization();

  const agentConfig = sectionOf(sections, "agent");

  const fields: ConfigField[] = [
    {
      name: "description",
      label: t("admin.fieldDescription"),
      type: "textarea",
      description: t("admin.fieldDescriptionDesc"),
      placeholder: "You are a helpful AI assistant...",
    },
    {
      name: "endGoal",
      label: t("admin.fieldEndGoal"),
      type: "textarea",
      description: t("admin.fieldEndGoalDesc"),
      placeholder: "Provide accurate information and insights...",
    },
    {
      name: "style",
      label: t("admin.fieldStyle"),
      type: "select",
      description: t("admin.fieldStyleDesc"),
      options: [
        { label: t("admin.styleProfessional"), value: "professional" },
        { label: t("admin.styleCasual"), value: "casual" },
        { label: t("admin.styleTechnical"), value: "technical" },
        { label: t("admin.styleConversational"), value: "conversational" },
        { label: t("admin.styleFormal"), value: "formal" },
      ],
    },
    {
      name: "improveOverTime",
      label: t("admin.fieldImproveOverTime"),
      type: "boolean",
      description: t("admin.fieldImproveOverTimeDesc"),
    },
    {
      name: "useFeedback",
      label: t("admin.fieldUseFeedback"),
      type: "boolean",
      description: t("admin.fieldUseFeedbackDesc"),
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin">
          <FaRobot size={32} />
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-background p-6"
    >
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-primary flex items-center gap-3">
            <FaRobot className="text-highlight" />
            {t("chat.agentConfiguration")}
          </h1>
          <p className="text-secondary mt-2">{t("admin.agentConfigSubtitle")}</p>
        </div>

        <ConfigSection
          title={t("admin.agentBehaviorTitle")}
          description={t("admin.agentBehaviorDesc")}
          icon={<FaRobot />}
          config={agentConfig}
          fields={fields}
          onSave={(updates) => updateSection("agent", updates)}
          saving={saving}
          error={error}
        />

        {/* Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <motion.div
            whileHover={{ y: -4 }}
            className="p-4 bg-highlight/10 rounded-lg border border-highlight/30"
          >
            <h4 className="font-semibold text-highlight mb-2">💡 Tips</h4>
            <ul className="text-sm text-secondary space-y-1">
              <li>• Keep descriptions concise but informative</li>
              <li>• Style affects how responses are formatted</li>
              <li>• Feedback helps improve accuracy over time</li>
            </ul>
          </motion.div>

          <motion.div
            whileHover={{ y: -4 }}
            className="p-4 bg-alt_color_a/10 rounded-lg border border-alt_color_a/30"
          >
            <h4 className="font-semibold text-alt_color_a mb-2">🎯 Current Settings</h4>
            <div className="text-sm text-secondary space-y-1">
              <p>
                {t("admin.currentSettingsStyle")}{" "}
                <span className="font-mono text-primary">
                  {configText(agentConfig, "style") || t("admin.notSet")}
                </span>
              </p>
              <p>
                {t("admin.currentSettingsLearning")}{" "}
                <span className="font-mono text-primary">
                  {configBool(agentConfig, "improveOverTime")
                    ? t("admin.enabled")
                    : t("admin.disabled")}
                </span>
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
