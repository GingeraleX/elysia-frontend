/**
 * Storage Configuration Page
 * Manage persistence settings for conversations and configurations
 */

"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { MdStorage } from "react-icons/md";
import ConfigSection, { ConfigField } from "@/app/components/admin/config-section";
import { configBool, configText, sectionOf, useSystemConfig } from "@/hooks/use-system-config";

/** The three cluster types the UI offers; anything else reads as "cloud". */
function clusterTypeOf(section: Record<string, unknown>): "cloud" | "local" | "custom" {
  const value = configText(section, "type");
  return value === "local" || value === "custom" ? value : "cloud";
}

export default function StorageConfigPage() {
  const { sections, updateSection, saving, error, loading } = useSystemConfig();
  const [storageType, setStorageType] = useState<"cloud" | "local" | "custom">(
    clusterTypeOf(sectionOf(sections, "storage")),
  );

  const storageConfig = sectionOf(sections, "storage");

  const getFields = (): ConfigField[] => {
    const baseFields: ConfigField[] = [
      {
        name: "saveConversationsToWeaviate",
        label: "Save Conversations",
        type: "boolean",
        description: "Persist chat conversations to Weaviate",
      },
      {
        name: "saveConfigurationsToWeaviate",
        label: "Save Configurations",
        type: "boolean",
        description: "Persist user configurations to Weaviate",
      },
      {
        name: "type",
        label: "Storage Type",
        type: "select",
        description: "Where to store persistence data",
        options: [
          { label: "Cloud (Weaviate Cloud)", value: "cloud" },
          { label: "Local (Docker)", value: "local" },
          { label: "Custom", value: "custom" },
        ],
      },
    ];

    if (storageType === "cloud") {
      return [
        ...baseFields,
        {
          name: "weaviateUrl",
          label: "Storage Cluster URL",
          type: "text",
          placeholder: "https://storage-cluster.weaviate.cloud",
        },
        {
          name: "apiKey",
          label: "API Key",
          type: "password",
          masked: true,
        },
      ];
    }

    if (storageType === "local") {
      return [
        ...baseFields,
        {
          name: "httpHost",
          label: "HTTP Host",
          type: "text",
          placeholder: "localhost",
        },
        {
          name: "httpPort",
          label: "HTTP Port",
          type: "number",
          placeholder: "8080",
        },
        {
          name: "grpcHost",
          label: "gRPC Host",
          type: "text",
          placeholder: "localhost",
        },
        {
          name: "grpcPort",
          label: "gRPC Port",
          type: "number",
          placeholder: "50051",
        },
      ];
    }

    if (storageType === "custom") {
      return [
        ...baseFields,
        {
          name: "customHttpHost",
          label: "HTTP Host",
          type: "text",
          placeholder: "storage.example.com",
        },
        {
          name: "customHttpPort",
          label: "HTTP Port",
          type: "number",
          placeholder: "8080",
        },
        {
          name: "customHttpSecure",
          label: "HTTP Secure (HTTPS)",
          type: "boolean",
        },
        {
          name: "customGrpcHost",
          label: "gRPC Host",
          type: "text",
          placeholder: "storage.example.com",
        },
        {
          name: "customGrpcPort",
          label: "gRPC Port",
          type: "number",
          placeholder: "50051",
        },
        {
          name: "customGrpcSecure",
          label: "gRPC Secure",
          type: "boolean",
        },
      ];
    }

    return baseFields;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin">
          <MdStorage size={32} />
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
            <MdStorage className="text-accent" />
            Storage Configuration
          </h1>
          <p className="text-secondary mt-2">
            Configure how conversations and configurations are persisted
          </p>
        </div>

        <ConfigSection
          title="Storage Settings"
          description="Manage persistence and backup storage"
          icon={<MdStorage />}
          config={{
            ...storageConfig,
            type: storageType,
          }}
          fields={getFields()}
          onSave={(updates) => {
            if (updates.type) setStorageType(updates.type as "cloud" | "local" | "custom");
            return updateSection("storage", updates);
          }}
          saving={saving}
          error={error}
        />

        {/* Storage Features */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <motion.div
            whileHover={{ y: -4 }}
            className="p-4 bg-accent/10 rounded-lg border border-accent/30"
          >
            <h4 className="font-semibold text-accent mb-2">💬 Conversations</h4>
            <p className="text-sm text-secondary">
              {configBool(storageConfig, "saveConversationsToWeaviate")
                ? "✓ Saving"
                : "✗ Not saving"}{" "}
              chat history
            </p>
          </motion.div>

          <motion.div
            whileHover={{ y: -4 }}
            className="p-4 bg-highlight/10 rounded-lg border border-highlight/30"
          >
            <h4 className="font-semibold text-highlight mb-2">⚙️ Configurations</h4>
            <p className="text-sm text-secondary">
              {configBool(storageConfig, "saveConfigurationsToWeaviate")
                ? "✓ Saving"
                : "✗ Not saving"}{" "}
              user configs
            </p>
          </motion.div>
        </div>

        {/* Storage Type Comparison */}
        <motion.div
          whileHover={{ y: -2 }}
          className="p-4 bg-warning/10 rounded-lg border border-warning/30"
        >
          <h4 className="font-semibold text-warning mb-3">📊 Storage Options</h4>
          <div className="text-sm text-secondary space-y-2">
            <div>
              <p className="font-medium">☁️ Cloud Storage</p>
              <p className="text-xs">Best for: Managed, scalable persistence</p>
            </div>
            <div className="mt-2">
              <p className="font-medium">🐳 Local Storage</p>
              <p className="text-xs">Best for: Development, single-server deployments</p>
            </div>
            <div className="mt-2">
              <p className="font-medium">🔧 Custom Storage</p>
              <p className="text-xs">Best for: Enterprise, self-hosted infrastructure</p>
            </div>
          </div>
        </motion.div>

        {/* Current Configuration */}
        <motion.div
          whileHover={{ y: -2 }}
          className="p-4 bg-alt_color_a/10 rounded-lg border border-alt_color_a/30"
        >
          <h4 className="font-semibold text-alt_color_a mb-3">📋 Active Configuration</h4>
          <div className="text-sm text-secondary space-y-2">
            <p>
              Type:{" "}
              <span className="font-mono text-primary">
                {configText(storageConfig, "type") || "cloud"}
              </span>
            </p>
            <p>
              Conversations:{" "}
              <span className="font-mono text-primary">
                {configBool(storageConfig, "saveConversationsToWeaviate") ? "Enabled" : "Disabled"}
              </span>
            </p>
            <p>
              Configurations:{" "}
              <span className="font-mono text-primary">
                {configBool(storageConfig, "saveConfigurationsToWeaviate") ? "Enabled" : "Disabled"}
              </span>
            </p>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
