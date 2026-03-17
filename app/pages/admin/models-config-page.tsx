/**
 * Models Configuration Page
 * Manage AI model providers and model selection
 */

"use client";

import React from "react";
import { motion } from "framer-motion";
import { TbManualGearboxFilled } from "react-icons/tb";
import ConfigSection, { ConfigField } from "@/app/components/admin/config-section";
import {
  configText,
  sectionOf,
  useSystemConfig,
} from "@/hooks/use-system-config";

export default function ModelsConfigPage() {
  const { sections, updateSection, saving, error, loading } = useSystemConfig();

  const modelsConfig = sectionOf(sections, "models");

  const fields: ConfigField[] = [
    {
      name: "baseProvider",
      label: "Base Model Provider",
      type: "select",
      description: "Provider for simpler, faster tasks",
      options: [
        { label: "OpenAI", value: "openai" },
        { label: "Anthropic", value: "anthropic" },
        { label: "HuggingFace", value: "huggingface" },
        { label: "Local", value: "local" },
      ],
    },
    {
      name: "baseModel",
      label: "Base Model",
      type: "text",
      description: "Model name for base provider (e.g., gpt-3.5-turbo, claude-3-haiku)",
      placeholder: "gpt-3.5-turbo",
    },
    {
      name: "complexProvider",
      label: "Complex Model Provider",
      type: "select",
      description: "Provider for complex, accurate tasks",
      options: [
        { label: "OpenAI", value: "openai" },
        { label: "Anthropic", value: "anthropic" },
        { label: "HuggingFace", value: "huggingface" },
        { label: "Local", value: "local" },
      ],
    },
    {
      name: "complexModel",
      label: "Complex Model",
      type: "text",
      description: "Model name for complex provider (e.g., gpt-4, claude-3-opus)",
      placeholder: "gpt-4",
    },
    {
      name: "modelApiBase",
      label: "API Base URL",
      type: "text",
      description: "Custom API endpoint (optional)",
      placeholder: "https://api.openai.com/v1",
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin">
          <TbManualGearboxFilled size={32} />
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
            <TbManualGearboxFilled className="text-alt_color_a" />
            Model Configuration
          </h1>
          <p className="text-secondary mt-2">
            Select AI models for different types of tasks
          </p>
        </div>

        <ConfigSection
          title="Model Selection"
          description="Configure base and complex models for different task types"
          icon={<TbManualGearboxFilled />}
          config={modelsConfig}
          fields={fields}
          onSave={(updates) => updateSection("models", updates)}
          saving={saving}
          error={error}
        />

        {/* Model Info Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <motion.div
            whileHover={{ y: -4 }}
            className="p-4 bg-accent/10 rounded-lg border border-accent/30"
          >
            <h4 className="font-semibold text-accent mb-2">⚡ Base Model</h4>
            <p className="text-sm text-secondary mb-2">
              Used for faster, simpler tasks that don&apos;t require high accuracy
            </p>
            <div className="text-xs font-mono text-secondary space-y-1">
              <p>Provider: {configText(modelsConfig, "baseProvider")}</p>
              <p>Model: {configText(modelsConfig, "baseModel")}</p>
            </div>
          </motion.div>

          <motion.div
            whileHover={{ y: -4 }}
            className="p-4 bg-warning/10 rounded-lg border border-warning/30"
          >
            <h4 className="font-semibold text-warning mb-2">🚀 Complex Model</h4>
            <p className="text-sm text-secondary mb-2">
              Used for complex tasks requiring high accuracy and reasoning
            </p>
            <div className="text-xs font-mono text-secondary space-y-1">
              <p>Provider: {configText(modelsConfig, "complexProvider")}</p>
              <p>Model: {configText(modelsConfig, "complexModel")}</p>
            </div>
          </motion.div>
        </div>

        {/* Provider Guide */}
        <motion.div
          whileHover={{ y: -2 }}
          className="p-4 bg-highlight/10 rounded-lg border border-highlight/30"
        >
          <h4 className="font-semibold text-highlight mb-3">📚 Supported Providers</h4>
          <div className="grid grid-cols-2 gap-3 text-sm text-secondary">
            <div>
              <p className="font-medium">OpenAI</p>
              <p className="text-xs">gpt-4, gpt-3.5-turbo</p>
            </div>
            <div>
              <p className="font-medium">Anthropic</p>
              <p className="text-xs">claude-3-opus, claude-3-sonnet</p>
            </div>
            <div>
              <p className="font-medium">HuggingFace</p>
              <p className="text-xs">Various open models</p>
            </div>
            <div>
              <p className="font-medium">Local</p>
              <p className="text-xs">Self-hosted models</p>
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

