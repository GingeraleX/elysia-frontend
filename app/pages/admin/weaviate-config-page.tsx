/**
 * Weaviate Configuration Page
 * Manage Weaviate cluster connectivity for queries
 */

"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { FaDatabase } from "react-icons/fa";
import ConfigSection, { ConfigField } from "@/app/components/admin/config-section";
import { configText, sectionOf, useSystemConfig } from "@/hooks/use-system-config";

/** The three cluster types the UI offers; anything else reads as "cloud". */
function clusterTypeOf(section: Record<string, unknown>): "cloud" | "local" | "custom" {
  const value = configText(section, "type");
  return value === "local" || value === "custom" ? value : "cloud";
}

export default function WeaviateConfigPage() {
  const { sections, updateSection, validate, saving, error, loading } = useSystemConfig();
  const [clusterType, setClusterType] = useState<"cloud" | "local" | "custom">(
    clusterTypeOf(sectionOf(sections, "weaviate")),
  );

  const weaviateConfig = sectionOf(sections, "weaviate");

  const getFields = (): ConfigField[] => {
    const baseFields: ConfigField[] = [
      {
        name: "type",
        label: "Cluster Type",
        type: "select",
        description: "Choose between cloud-hosted, local, or custom Weaviate",
        options: [
          { label: "Cloud (Weaviate Cloud)", value: "cloud" },
          { label: "Local (Docker)", value: "local" },
          { label: "Custom", value: "custom" },
        ],
      },
    ];

    if (clusterType === "cloud") {
      return [
        ...baseFields,
        {
          name: "url",
          label: "Weaviate Cloud URL",
          type: "text",
          description: "Your Weaviate Cloud instance URL",
          placeholder: "https://my-cluster.weaviate.cloud",
        },
        {
          name: "apiKey",
          label: "API Key",
          type: "password",
          description: "Your Weaviate API key",
          masked: true,
        },
        {
          name: "grpcUrl",
          label: "gRPC URL",
          type: "text",
          description: "gRPC endpoint for the cluster",
          placeholder: "my-cluster.weaviate.cloud:50051",
        },
      ];
    }

    if (clusterType === "local") {
      return [
        ...baseFields,
        {
          name: "localHttpPort",
          label: "HTTP Port",
          type: "number",
          description: "Local Weaviate HTTP port",
          placeholder: "8080",
        },
        {
          name: "localGrpcPort",
          label: "gRPC Port",
          type: "number",
          description: "Local Weaviate gRPC port",
          placeholder: "50051",
        },
      ];
    }

    if (clusterType === "custom") {
      return [
        ...baseFields,
        {
          name: "customHttpHost",
          label: "HTTP Host",
          type: "text",
          description: "Custom cluster HTTP hostname",
          placeholder: "weaviate.example.com",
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
          description: "Custom cluster gRPC hostname",
          placeholder: "weaviate.example.com",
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
          <FaDatabase size={32} />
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
            <FaDatabase className="text-highlight" />
            Weaviate Configuration
          </h1>
          <p className="text-secondary mt-2">Configure your Weaviate vector database cluster</p>
        </div>

        <ConfigSection
          title="Weaviate Cluster"
          description="Set up connection to your Weaviate instance"
          icon={<FaDatabase />}
          config={{
            ...weaviateConfig,
            type: clusterType,
          }}
          fields={getFields()}
          onSave={(updates) => {
            if (updates.type) setClusterType(updates.type as "cloud" | "local" | "custom");
            return updateSection("weaviate", updates);
          }}
          saving={saving}
          error={error}
        />

        {/* Connection Type Info */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <motion.div
            whileHover={{ y: -4 }}
            className={`p-4 rounded-lg border-2 transition-colors cursor-pointer ${
              clusterType === "cloud"
                ? "bg-highlight/10 border-highlight/50"
                : "bg-background_alt border-border"
            }`}
          >
            <h4 className="font-semibold mb-2">☁️ Cloud</h4>
            <p className="text-xs text-secondary">Weaviate Cloud Service hosted solution</p>
          </motion.div>

          <motion.div
            whileHover={{ y: -4 }}
            className={`p-4 rounded-lg border-2 transition-colors cursor-pointer ${
              clusterType === "local"
                ? "bg-accent/10 border-accent/50"
                : "bg-background_alt border-border"
            }`}
          >
            <h4 className="font-semibold mb-2">🐳 Local</h4>
            <p className="text-xs text-secondary">Docker instance on localhost</p>
          </motion.div>

          <motion.div
            whileHover={{ y: -4 }}
            className={`p-4 rounded-lg border-2 transition-colors cursor-pointer ${
              clusterType === "custom"
                ? "bg-alt_color_a/10 border-alt_color_a/50"
                : "bg-background_alt border-border"
            }`}
          >
            <h4 className="font-semibold mb-2">🔧 Custom</h4>
            <p className="text-xs text-secondary">Self-hosted or enterprise deployment</p>
          </motion.div>
        </div>

        {/* Validation Button */}
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={validate}
          className="w-full py-3 px-4 bg-accent/10 hover:bg-accent/20 text-accent border border-accent/25 hover:border-accent/40 rounded-lg font-medium transition-colors"
        >
          ✓ Test Connection
        </motion.button>

        {/* Current Settings */}
        <motion.div
          whileHover={{ y: -2 }}
          className="p-4 bg-highlight/10 rounded-lg border border-highlight/30"
        >
          <h4 className="font-semibold text-highlight mb-3">📋 Current Configuration</h4>
          <div className="text-sm text-secondary space-y-2">
            <p>
              Type:{" "}
              <span className="font-mono text-primary">
                {configText(weaviateConfig, "type") || "cloud"}
              </span>
            </p>
            {configText(weaviateConfig, "url") && (
              <p>
                URL:{" "}
                <span className="font-mono text-primary">{configText(weaviateConfig, "url")}</span>
              </p>
            )}
            <p>
              gRPC Port:{" "}
              <span className="font-mono text-primary">
                {configText(weaviateConfig, "grpcPort") || "50051"}
              </span>
            </p>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
