/**
 * API Keys Configuration Page
 * Manage API keys for external services
 */

"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { IoKeyOutline, IoAdd, IoClose } from "react-icons/io5";
import ConfigSection, { ConfigField } from "@/app/components/admin/config-section";
import {
  configRecord,
  sectionOf,
  useSystemConfig,
} from "@/hooks/use-system-config";

export default function ApiKeysConfigPage() {
  const { sections, updateSection, saving, error, loading } = useSystemConfig();
  const [newKey, setNewKey] = useState({ name: "", value: "" });
  const [showAddForm, setShowAddForm] = useState(false);

  const apiKeysConfig = sectionOf(sections, "apiKeys");
  const customKeys = configRecord(apiKeysConfig, "customKeys");

  const standardFields: ConfigField[] = [
    {
      name: "openaiKey",
      label: "OpenAI API Key",
      type: "password",
      description: "Your OpenAI API key for GPT models",
      masked: true,
    },
    {
      name: "anthropicKey",
      label: "Anthropic API Key",
      type: "password",
      description: "Your Anthropic API key for Claude models",
      masked: true,
    },
    {
      name: "huggingfaceKey",
      label: "HuggingFace API Key",
      type: "password",
      description: "Your HuggingFace API key for open models",
      masked: true,
    },
    {
      name: "weaviateApiKey",
      label: "Weaviate Query API Key",
      type: "password",
      description: "API key for your Weaviate query cluster",
      masked: true,
    },
    {
      name: "storageWeaviateApiKey",
      label: "Weaviate Storage API Key",
      type: "password",
      description: "API key for your Weaviate storage cluster",
      masked: true,
    },
  ];

  const handleAddCustomKey = async () => {
    if (!newKey.name || !newKey.value) return;

    const updated = await updateSection("apiKeys", {
      customKeys: {
        ...customKeys,
        [newKey.name]: newKey.value,
      },
    });

    if (updated) {
      setNewKey({ name: "", value: "" });
      setShowAddForm(false);
    }
  };

  const handleRemoveCustomKey = async (keyName: string) => {
    const nextKeys = { ...customKeys };
    delete nextKeys[keyName];

    await updateSection("apiKeys", {
      customKeys: nextKeys,
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin">
          <IoKeyOutline size={32} />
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
            <IoKeyOutline className="text-error" />
            API Keys Configuration
          </h1>
          <p className="text-secondary mt-2">
            Manage API keys for external services and providers
          </p>
        </div>

        {/* Standard API Keys */}
        <ConfigSection
          title="Provider API Keys"
          description="Configure API keys for standard service providers"
          icon={<IoKeyOutline />}
          config={apiKeysConfig}
          fields={standardFields}
          onSave={(updates) => updateSection("apiKeys", updates)}
          saving={saving}
          error={error}
        />

        {/* Custom Keys Section */}
        <motion.div
          className="bg-background_alt rounded-lg border border-border overflow-hidden"
        >
          <div className="flex items-center justify-between p-6 border-b border-border bg-foreground/20">
            <div>
              <h3 className="text-lg font-semibold text-primary">Custom API Keys</h3>
              <p className="text-sm text-secondary">Add keys for custom or third-party providers</p>
            </div>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowAddForm(!showAddForm)}
              className="p-2 rounded hover:bg-accent/10 text-accent border border-transparent hover:border-accent/20 transition-colors"
            >
              <IoAdd size={24} />
            </motion.button>
          </div>

          <div className="p-6 space-y-4">
            {/* Add Form */}
            {showAddForm && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 border border-dashed border-accent/40 rounded-lg space-y-4"
              >
                <input
                  type="text"
                  placeholder="Key name (e.g., custom_provider)"
                  value={newKey.name}
                  onChange={(e) => setNewKey({ ...newKey, name: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-border bg-background_alt text-primary focus:outline-none focus:ring-2 focus:ring-accent/50"
                />
                <input
                  type="password"
                  placeholder="API key value"
                  value={newKey.value}
                  onChange={(e) => setNewKey({ ...newKey, value: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-border bg-background_alt text-primary focus:outline-none focus:ring-2 focus:ring-accent/50"
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleAddCustomKey}
                    disabled={!newKey.name || !newKey.value}
                    className="flex-1 py-2 px-4 bg-accent/10 hover:bg-accent/20 text-accent border border-accent/25 hover:border-accent/40 rounded font-medium disabled:opacity-50 transition-colors"
                  >
                    Add Key
                  </button>
                  <button
                    onClick={() => setShowAddForm(false)}
                    className="py-2 px-4 bg-foreground/30 hover:bg-foreground/50 text-secondary rounded font-medium transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </motion.div>
            )}

            {/* Custom Keys List */}
            {Object.keys(customKeys).length > 0 ? (
              <div className="space-y-2">
                {Object.entries(customKeys).map(([keyName, _]) => (
                  <motion.div
                    key={keyName}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center justify-between p-3 bg-foreground/30 border border-border/50 rounded"
                  >
                    <div className="flex-1">
                      <p className="font-mono text-sm text-primary">{keyName}</p>
                      <p className="text-xs text-secondary">Custom key</p>
                    </div>
                    <button
                      onClick={() => handleRemoveCustomKey(keyName)}
                      className="p-2 text-error hover:bg-error/10 border border-transparent hover:border-error/20 rounded transition-colors"
                    >
                      <IoClose size={20} />
                    </button>
                  </motion.div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-secondary text-center py-4">
                No custom keys added yet
              </p>
            )}
          </div>
        </motion.div>

        {/* Security Warning */}
        <motion.div
          whileHover={{ y: -2 }}
          className="p-4 bg-error/10 rounded-lg border border-error/30"
        >
          <h4 className="font-semibold text-error mb-2">⚠️ Security Notice</h4>
          <ul className="text-sm text-secondary space-y-1">
            <li>• API keys are displayed as <code className="bg-error/10 text-error px-1">***</code> in the UI</li>
            <li>• Never share your API keys in logs or with unauthorized users</li>
            <li>• Rotate keys regularly for enhanced security</li>
            <li>• Use environment variables in production</li>
          </ul>
        </motion.div>

        {/* Supported Providers */}
        <motion.div
          whileHover={{ y: -2 }}
          className="p-4 bg-highlight/10 rounded-lg border border-highlight/30"
        >
          <h4 className="font-semibold text-highlight mb-3">📚 Supported Providers</h4>
          <div className="grid grid-cols-2 gap-3 text-sm text-secondary">
            <div>
              <p className="font-medium">OpenAI</p>
              <p className="text-xs">GPT-4, GPT-3.5-turbo</p>
            </div>
            <div>
              <p className="font-medium">Anthropic</p>
              <p className="text-xs">Claude 3 models</p>
            </div>
            <div>
              <p className="font-medium">HuggingFace</p>
              <p className="text-xs">Open source models</p>
            </div>
            <div>
              <p className="font-medium">Weaviate</p>
              <p className="text-xs">Vector database</p>
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

