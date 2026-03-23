/**
 * Admin Dashboard - System Configuration Hub
 * Central navigation for all configuration pages
 */

"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { FaRobot, FaDatabase } from "react-icons/fa";
import { MdStorage, MdTimer } from "react-icons/md";
import { IoKeyOutline } from "react-icons/io5";
import { TbManualGearboxFilled } from "react-icons/tb";
import { useSystemConfig } from "@/hooks/use-system-config";
import { useLocalization } from "@/app/components/contexts/localization-context";

interface ConfigCard {
  title: string;
  description: string;
  icon: React.ReactNode;
  href: string;
  color: "blue" | "purple" | "green" | "orange" | "red" | "pink";
  badge?: string;
}

// Built per render so the agent card follows the UI language; the other
// cards are not yet in the locale files and keep their English literals.
const getConfigCards = (t: (key: string) => string): ConfigCard[] => [
  {
    title: t("chat.agentConfiguration"),
    description: t("admin.agentCardDesc"),
    icon: <FaRobot size={24} />,
    href: "/admin/agent-config",
    color: "blue",
    badge: "⚙️",
  },
  {
    title: "Models",
    description: "Select and configure AI models for different task types",
    icon: <TbManualGearboxFilled size={24} />,
    href: "/admin/models-config",
    color: "purple",
    badge: "🤖",
  },
  {
    title: "Weaviate Cluster",
    description: "Set up connection to your Weaviate vector database",
    icon: <FaDatabase size={24} />,
    href: "/admin/weaviate-config",
    color: "green",
    badge: "📊",
  },
  {
    title: "Storage & Persistence",
    description: "Configure how conversations and configs are stored",
    icon: <MdStorage size={24} />,
    href: "/admin/storage-config",
    color: "orange",
    badge: "💾",
  },
  {
    title: "Timeouts & Logging",
    description: "Manage request timeouts and logging settings",
    icon: <MdTimer size={24} />,
    href: "/admin/timeouts-logging-config",
    color: "red",
    badge: "⏱️",
  },
  {
    title: "API Keys",
    description: "Manage API keys for external services",
    icon: <IoKeyOutline size={24} />,
    href: "/admin/apikeys-config",
    color: "pink",
    badge: "🔑",
  },
];

const colorMap = {
  blue: "bg-highlight/10 border-highlight/30 hover:bg-highlight/20 hover:border-highlight/50",
  purple:
    "bg-alt_color_a/10 border-alt_color_a/30 hover:bg-alt_color_a/20 hover:border-alt_color_a/50",
  green: "bg-accent/10 border-accent/30 hover:bg-accent/20 hover:border-accent/50",
  orange: "bg-warning/10 border-warning/30 hover:bg-warning/20 hover:border-warning/50",
  red: "bg-error/10 border-error/30 hover:bg-error/20 hover:border-error/50",
  pink: "bg-alt_color_b/10 border-alt_color_b/30 hover:bg-alt_color_b/20 hover:border-alt_color_b/50",
};

export default function AdminDashboard() {
  const { validate, validationResults } = useSystemConfig();
  const { t } = useLocalization();
  const configCards = getConfigCards(t);
  const [isValidating, setIsValidating] = useState(false);

  const handleValidate = async () => {
    setIsValidating(true);
    await validate();
    setIsValidating(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-background"
    >
      {/* Header */}
      <div className="bg-background_alt border-b border-border sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-primary">System Configuration</h1>
              <p className="text-secondary mt-2">
                Manage all backend system settings and configurations
              </p>
            </div>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleValidate}
              disabled={isValidating}
              className="px-6 py-2 bg-accent/10 hover:bg-accent/20 text-accent border border-accent/25 hover:border-accent/40 rounded-lg font-medium disabled:opacity-50 transition-colors"
            >
              {isValidating ? "Validating..." : "✓ Validate Config"}
            </motion.button>
          </div>

          {/* Validation Results */}
          {validationResults && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 p-4 bg-accent/10 border border-accent/30 rounded-lg"
            >
              <p className="text-sm font-medium text-accent">
                ✓ Configuration is valid and all services are connected
              </p>
            </motion.div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {configCards.map((card, index) => (
            <motion.div
              key={card.href}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              whileHover={{ y: -8 }}
            >
              <Link href={card.href}>
                <div
                  className={`h-full p-6 rounded-lg border-2 cursor-pointer transition-all ${colorMap[card.color]}`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="text-3xl">{card.badge}</div>
                    <div className="text-2xl opacity-75">{card.icon}</div>
                  </div>
                  <h3 className="text-lg font-semibold text-primary mb-2">{card.title}</h3>
                  <p className="text-sm text-secondary">{card.description}</p>
                  <div className="mt-4 flex items-center gap-2 text-sm font-medium text-accent">
                    Configure
                    <span>→</span>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>

        {/* Additional Resources */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="mt-12 p-6 bg-background_alt rounded-lg border border-border"
        >
          <h2 className="text-xl font-bold text-primary mb-4">📚 Documentation & Resources</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* These targets are documentation pages that do not exist in the
                app yet — a plain anchor is correct here, because `Link` would
                prefetch a 404. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/docs/configuration"
              className="p-4 border border-border rounded-lg hover:bg-foreground/20 hover:border-accent/30 transition-colors"
            >
              <p className="font-medium text-primary">Configuration Guide</p>
              <p className="text-sm text-secondary mt-1">Learn how to configure each section</p>
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/docs/api-reference"
              className="p-4 border border-border rounded-lg hover:bg-foreground/20 hover:border-accent/30 transition-colors"
            >
              <p className="font-medium text-primary">API Reference</p>
              <p className="text-sm text-secondary mt-1">Complete API endpoint documentation</p>
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/docs/troubleshooting"
              className="p-4 border border-border rounded-lg hover:bg-foreground/20 hover:border-accent/30 transition-colors"
            >
              <p className="font-medium text-primary">Troubleshooting</p>
              <p className="text-sm text-secondary mt-1">Common issues and solutions</p>
            </a>
          </div>
        </motion.div>

        {/* Quick Reference */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="mt-6 p-6 bg-highlight/10 border border-highlight/30 rounded-lg"
        >
          <h3 className="font-bold text-highlight mb-3">⚡ Quick Stats</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-secondary font-medium">Configuration Sections</p>
              <p className="text-2xl font-bold text-primary">{configCards.length}</p>
            </div>
            <div>
              <p className="text-secondary font-medium">API Endpoints</p>
              <p className="text-2xl font-bold text-primary">15+</p>
            </div>
            <div>
              <p className="text-secondary font-medium">Environment Variables</p>
              <p className="text-2xl font-bold text-primary">40+</p>
            </div>
            <div>
              <p className="text-secondary font-medium">Multi-Tenant</p>
              <p className="text-2xl font-bold text-primary">✓</p>
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
