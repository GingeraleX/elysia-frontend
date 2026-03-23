/**
 * Timeouts & Logging Configuration Page
 * Manage request timeouts and logging settings
 */

"use client";

import React from "react";
import { motion } from "framer-motion";
import { MdTimer, MdTextsms } from "react-icons/md";
import ConfigSection, { ConfigField } from "@/app/components/admin/config-section";
import { configBool, configText, sectionOf, useSystemConfig } from "@/hooks/use-system-config";

export default function TimeoutsLoggingConfigPage() {
  const { sections, updateSection, saving, error, loading } = useSystemConfig();

  const timeoutsConfig = sectionOf(sections, "timeouts");
  const loggingConfig = sectionOf(sections, "logging");

  const timeoutFields: ConfigField[] = [
    {
      name: "treeTimeout",
      label: "Tree/Conversation Timeout",
      type: "number",
      description: "Maximum time for conversation tree operations (milliseconds)",
      placeholder: "30000",
    },
    {
      name: "clientTimeout",
      label: "Client Request Timeout",
      type: "number",
      description: "Maximum time for client-side requests (milliseconds)",
      placeholder: "30000",
    },
    {
      name: "apiTimeout",
      label: "API Call Timeout",
      type: "number",
      description: "Maximum time for external API calls (milliseconds)",
      placeholder: "30000",
    },
  ];

  const loggingFields: ConfigField[] = [
    {
      name: "level",
      label: "Logging Level",
      type: "select",
      description: "Verbosity of application logging",
      options: [
        { label: "Debug (Most Verbose)", value: "debug" },
        { label: "Info (Standard)", value: "info" },
        { label: "Warn (Warnings Only)", value: "warn" },
        { label: "Error (Errors Only)", value: "error" },
      ],
    },
    {
      name: "enableDetailedLogging",
      label: "Enable Detailed Logging",
      type: "boolean",
      description: "Include additional context and stack traces in logs",
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin">
          <MdTimer size={32} />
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
            <MdTimer className="text-warning" />
            Timeouts & Logging
          </h1>
          <p className="text-secondary mt-2">Configure request timeouts and logging behavior</p>
        </div>

        {/* Timeouts Section */}
        <ConfigSection
          title="Request Timeouts"
          description="Set timeout limits for different operation types"
          icon={<MdTimer />}
          config={timeoutsConfig}
          fields={timeoutFields}
          onSave={(updates) => updateSection("timeouts", updates)}
          saving={saving}
          error={error}
        />

        {/* Logging Section */}
        <ConfigSection
          title="Logging Configuration"
          description="Control application logging verbosity and detail level"
          icon={<MdTextsms />}
          config={loggingConfig}
          fields={loggingFields}
          onSave={(updates) => updateSection("logging", updates)}
          saving={saving}
          error={error}
        />

        {/* Timeout Info Cards */}
        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-primary">⏱️ Timeout Values</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <motion.div
              whileHover={{ y: -4 }}
              className="p-4 bg-highlight/10 rounded-lg border border-highlight/30"
            >
              <p className="text-sm font-medium text-highlight">Tree Operations</p>
              <p className="text-2xl font-bold text-primary mt-2">
                {configText(timeoutsConfig, "treeTimeout") || "30000"}
              </p>
              <p className="text-xs text-secondary mt-1">ms</p>
            </motion.div>

            <motion.div
              whileHover={{ y: -4 }}
              className="p-4 bg-accent/10 rounded-lg border border-accent/30"
            >
              <p className="text-sm font-medium text-accent">Client Requests</p>
              <p className="text-2xl font-bold text-primary mt-2">
                {configText(timeoutsConfig, "clientTimeout") || "30000"}
              </p>
              <p className="text-xs text-secondary mt-1">ms</p>
            </motion.div>

            <motion.div
              whileHover={{ y: -4 }}
              className="p-4 bg-alt_color_a/10 rounded-lg border border-alt_color_a/30"
            >
              <p className="text-sm font-medium text-alt_color_a">API Calls</p>
              <p className="text-2xl font-bold text-primary mt-2">
                {configText(timeoutsConfig, "apiTimeout") || "30000"}
              </p>
              <p className="text-xs text-secondary mt-1">ms</p>
            </motion.div>
          </div>
        </div>

        {/* Logging Info Cards */}
        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-primary">📝 Logging Configuration</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <motion.div
              whileHover={{ y: -4 }}
              className="p-4 bg-warning/10 rounded-lg border border-warning/30"
            >
              <p className="text-sm font-medium text-warning mb-2">Level</p>
              <div className="flex items-center gap-2">
                <span
                  className={`px-3 py-1 rounded text-sm font-medium ${
                    configText(loggingConfig, "level") === "debug"
                      ? "bg-alt_color_a/20 text-alt_color_a"
                      : configText(loggingConfig, "level") === "info"
                        ? "bg-highlight/20 text-highlight"
                        : configText(loggingConfig, "level") === "warn"
                          ? "bg-warning/20 text-warning"
                          : "bg-error/20 text-error"
                  }`}
                >
                  {(configText(loggingConfig, "level") || "info").toUpperCase()}
                </span>
              </div>
            </motion.div>

            <motion.div
              whileHover={{ y: -4 }}
              className="p-4 bg-highlight/10 rounded-lg border border-highlight/30"
            >
              <p className="text-sm font-medium text-highlight mb-2">Detailed Logging</p>
              <div className="flex items-center gap-2">
                <span
                  className={`px-3 py-1 rounded text-sm font-medium ${
                    configBool(loggingConfig, "enableDetailedLogging")
                      ? "bg-accent/20 text-accent"
                      : "bg-foreground/30 text-secondary"
                  }`}
                >
                  {configBool(loggingConfig, "enableDetailedLogging") ? "Enabled" : "Disabled"}
                </span>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Tips */}
        <motion.div
          whileHover={{ y: -2 }}
          className="p-4 bg-highlight/10 rounded-lg border border-highlight/30"
        >
          <h4 className="font-semibold text-highlight mb-3">💡 Tips</h4>
          <ul className="text-sm text-secondary space-y-2">
            <li>
              • <span className="font-medium text-primary">Timeout values</span> are in milliseconds
              (1000ms = 1s)
            </li>
            <li>
              • <span className="font-medium text-primary">Debug level</span> is useful for
              development but impacts performance
            </li>
            <li>
              • <span className="font-medium text-primary">Detailed logging</span> includes stack
              traces for troubleshooting
            </li>
            <li>• Increase timeouts if you have slow networks or API calls</li>
          </ul>
        </motion.div>
      </div>
    </motion.div>
  );
}
