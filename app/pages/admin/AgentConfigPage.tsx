/**
 * Agent Configuration Page
 * Manages agent behavior, style, and feedback settings
 */

"use client";

import React from "react";
import { motion } from "framer-motion";
import { FaRobot } from "react-icons/fa";
import ConfigSection, { ConfigField } from "@/app/components/admin/ConfigSection";
import { useSystemConfig } from "@/hooks/useSystemConfig";

export default function AgentConfigPage() {
  const { sections, updateSection, saving, error, loading } = useSystemConfig();

  const agentConfig = sections.agent || {};

  const fields: ConfigField[] = [
    {
      name: "description",
      label: "Agent Description",
      type: "textarea",
      description: "System prompt and general behavior instructions for the agent",
      placeholder: "You are a helpful AI assistant...",
    },
    {
      name: "endGoal",
      label: "End Goal",
      type: "textarea",
      description: "The primary objective or end goal for the agent",
      placeholder: "Provide accurate information and insights...",
    },
    {
      name: "style",
      label: "Communication Style",
      type: "select",
      description: "How the agent should communicate",
      options: [
        { label: "Professional", value: "professional" },
        { label: "Casual", value: "casual" },
        { label: "Technical", value: "technical" },
        { label: "Conversational", value: "conversational" },
        { label: "Formal", value: "formal" },
      ],
    },
    {
      name: "improveOverTime",
      label: "Improve Over Time",
      type: "boolean",
      description: "Allow agent to learn and improve from feedback",
    },
    {
      name: "useFeedback",
      label: "Use Feedback",
      type: "boolean",
      description: "Enable feedback mechanism for model improvement",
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
            Agent Configuration
          </h1>
          <p className="text-secondary mt-2">
            Configure agent behavior, communication style, and learning capabilities
          </p>
        </div>

        <ConfigSection
          title="Agent Behavior"
          description="Configure how your agent behaves and communicates"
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
              <p>Style: <span className="font-mono text-primary">{agentConfig.style || "Not set"}</span></p>
              <p>Learning: <span className="font-mono text-primary">{agentConfig.improveOverTime ? "Enabled" : "Disabled"}</span></p>
            </div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

