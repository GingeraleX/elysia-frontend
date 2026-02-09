/**
 * ConfigSection Component - Reusable configuration section UI
 * Displays configuration fields with validation and save/cancel
 */

"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { MdEdit, MdSave, MdClose, MdCheckCircle, MdError } from "react-icons/md";

/** Coerce an unknown config value into a string for text-like inputs, keeping
 *  the original falsy → "" behaviour. */
function toInputValue(value: unknown): string {
  return value ? String(value) : "";
}

interface ConfigSectionProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  config: Record<string, unknown>;
  fields: ConfigField[];
  onSave: (updates: Record<string, unknown>) => Promise<boolean>;
  saving: boolean;
  error?: string | null;
}

export interface ConfigField {
  name: string;
  label: string;
  type: "text" | "number" | "boolean" | "select" | "textarea" | "password";
  description?: string;
  placeholder?: string;
  options?: { label: string; value: string | number }[];
  required?: boolean;
  masked?: boolean; // Hide value in UI (for sensitive data)
}

export default function ConfigSection({
  title,
  description,
  icon,
  config,
  fields,
  onSave,
  saving,
  error,
}: ConfigSectionProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(config);
  const [localError, setLocalError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSave = async () => {
    try {
      setLocalError(null);
      const updates: Record<string, unknown> = {};

      // Only include fields that have changed
      fields.forEach((field) => {
        if (formData[field.name] !== config[field.name]) {
          updates[field.name] = formData[field.name];
        }
      });

      if (Object.keys(updates).length === 0) {
        setIsEditing(false);
        return;
      }

      const success = await onSave(updates);
      if (success) {
        setSuccess(true);
        setIsEditing(false);
        setTimeout(() => setSuccess(false), 3000);
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Failed to save");
    }
  };

  const handleCancel = () => {
    setFormData(config);
    setIsEditing(false);
    setLocalError(null);
  };

  const renderField = (field: ConfigField) => {
    const value = formData[field.name];

    if (!isEditing) {
      // Display mode
      return (
        <div key={field.name} className="flex items-center justify-between p-3 bg-foreground/30 rounded border border-border/50">
          <div className="flex-1">
            <p className="text-sm font-medium text-primary">{field.label}</p>
            {field.description && (
              <p className="text-xs text-secondary mt-1">{field.description}</p>
            )}
          </div>
          <div className="text-right">
            {field.type === "boolean" ? (
              <div className={`px-3 py-1 rounded text-sm font-medium ${
                value ? "bg-accent/20 text-accent" : "bg-error/20 text-error"
              }`}>
                {value ? "Enabled" : "Disabled"}
              </div>
            ) : field.masked && value ? (
              <code className="bg-foreground px-2 py-1 rounded text-xs">***</code>
            ) : (
              <code className="bg-foreground px-2 py-1 rounded text-xs truncate max-w-xs">
                {typeof value === "object" ? JSON.stringify(value).slice(0, 50) : String(value)}
              </code>
            )}
          </div>
        </div>
      );
    }

    // Edit mode
    const inputCls = "mt-2 w-full px-3 py-2 rounded border border-border bg-background_alt text-primary focus:outline-none focus:ring-2 focus:ring-accent/50 focus:border-accent/50";

    switch (field.type) {
      case "boolean":
        return (
          <div key={field.name} className="mb-4">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(value)}
                onChange={(e) =>
                  setFormData({ ...formData, [field.name]: e.target.checked })
                }
                className="w-5 h-5 rounded accent-accent"
              />
              <div>
                <p className="text-sm font-medium text-primary">
                  {field.label}
                </p>
                {field.description && (
                  <p className="text-xs text-secondary">
                    {field.description}
                  </p>
                )}
              </div>
            </label>
          </div>
        );

      case "select":
        return (
          <div key={field.name} className="mb-4">
            <label className="block">
              <span className="text-sm font-medium text-primary">
                {field.label}
              </span>
              {field.description && (
                <p className="text-xs text-secondary mb-2">
                  {field.description}
                </p>
              )}
              <select
                value={toInputValue(value)}
                onChange={(e) =>
                  setFormData({ ...formData, [field.name]: e.target.value })
                }
                className={inputCls}
              >
                <option value="">Select an option</option>
                {field.options?.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        );

      case "textarea":
        return (
          <div key={field.name} className="mb-4">
            <label className="block">
              <span className="text-sm font-medium text-primary">
                {field.label}
              </span>
              {field.description && (
                <p className="text-xs text-secondary mb-2">
                  {field.description}
                </p>
              )}
              <textarea
                value={toInputValue(value)}
                onChange={(e) =>
                  setFormData({ ...formData, [field.name]: e.target.value })
                }
                placeholder={field.placeholder}
                className={`${inputCls} resize-none h-24`}
              />
            </label>
          </div>
        );

      case "password":
        return (
          <div key={field.name} className="mb-4">
            <label className="block">
              <span className="text-sm font-medium text-primary">
                {field.label}
              </span>
              {field.description && (
                <p className="text-xs text-secondary mb-2">
                  {field.description}
                </p>
              )}
              <input
                type="password"
                value={toInputValue(value)}
                onChange={(e) =>
                  setFormData({ ...formData, [field.name]: e.target.value })
                }
                placeholder={field.placeholder}
                className={inputCls}
              />
            </label>
          </div>
        );

      case "number":
        return (
          <div key={field.name} className="mb-4">
            <label className="block">
              <span className="text-sm font-medium text-primary">
                {field.label}
              </span>
              {field.description && (
                <p className="text-xs text-secondary mb-2">
                  {field.description}
                </p>
              )}
              <input
                type="number"
                value={toInputValue(value)}
                onChange={(e) =>
                  setFormData({ ...formData, [field.name]: parseInt(e.target.value) })
                }
                placeholder={field.placeholder}
                className={inputCls}
              />
            </label>
          </div>
        );

      case "text":
      default:
        return (
          <div key={field.name} className="mb-4">
            <label className="block">
              <span className="text-sm font-medium text-primary">
                {field.label}
              </span>
              {field.description && (
                <p className="text-xs text-secondary mb-2">
                  {field.description}
                </p>
              )}
              <input
                type="text"
                value={toInputValue(value)}
                onChange={(e) =>
                  setFormData({ ...formData, [field.name]: e.target.value })
                }
                placeholder={field.placeholder}
                className={inputCls}
              />
            </label>
          </div>
        );
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full bg-background_alt rounded-lg border border-border overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between p-6 border-b border-border bg-foreground/20">
        <div className="flex items-center gap-3">
          {icon && <div className="w-8 h-8 text-accent">{icon}</div>}
          <div>
            <h3 className="text-lg font-semibold text-primary">{title}</h3>
            {description && (
              <p className="text-sm text-secondary">{description}</p>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {success && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="text-accent"
            >
              <MdCheckCircle size={24} />
            </motion.div>
          )}
          {isEditing ? (
            <>
              <button
                onClick={handleSave}
                disabled={saving}
                className="p-2 rounded hover:bg-accent/10 text-accent border border-transparent hover:border-accent/20 disabled:opacity-50 transition-colors"
              >
                <MdSave size={20} />
              </button>
              <button
                onClick={handleCancel}
                disabled={saving}
                className="p-2 rounded hover:bg-error/10 text-error border border-transparent hover:border-error/20 transition-colors"
              >
                <MdClose size={20} />
              </button>
            </>
          ) : (
            <button
              onClick={() => setIsEditing(true)}
              className="p-2 rounded hover:bg-accent/10 text-accent border border-transparent hover:border-accent/20 transition-colors"
            >
              <MdEdit size={20} />
            </button>
          )}
        </div>
      </div>

      {/* Error Message */}
      {(localError || error) && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="px-6 py-3 bg-error/10 border-b border-error/30 flex items-start gap-3"
        >
          <MdError className="text-error mt-0.5 flex-shrink-0" size={20} />
          <p className="text-sm text-error">{localError || error}</p>
        </motion.div>
      )}

      {/* Content */}
      <div className="p-6">
        {isEditing ? (
          <div className="space-y-4">{fields.map((field) => renderField(field))}</div>
        ) : (
          <div className="space-y-2">{fields.map((field) => renderField(field))}</div>
        )}
      </div>
    </motion.div>
  );
}

