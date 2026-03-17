/**
 * useSystemConfig Hook - Load and manage system configuration
 *
 * Loads from the backend's /system/config/* routes through the Eden client, so a
 * renamed route or a changed payload is a compile error rather than a silent 404.
 *
 * Sections are records of unknown values on purpose. The admin pages drive them
 * through `ConfigSection` + a `fields` list, which indexes by field name; only a
 * handful of read sites need a concrete value, and they use the accessors below
 * rather than casting. Typing all seventeen payloads individually would be a
 * bigger promise than the route currently keeps.
 */

import { useState, useCallback, useEffect } from "react";
import { api } from "@/lib/eden";
import { edenMessage, isRecord } from "@/lib/queries/eden";

export type ConfigSection = Record<string, unknown>;

export interface SystemConfigSection {
  agent?: ConfigSection;
  models?: ConfigSection;
  weaviate?: ConfigSection;
  storage?: ConfigSection;
  timeouts?: ConfigSection;
  logging?: ConfigSection;
  apiKeys?: ConfigSection;
  backend?: ConfigSection;
  database?: ConfigSection;
  auth?: ConfigSection;
  embeddings?: ConfigSection;
  agents?: ConfigSection;
  vectorStore?: ConfigSection;
  cache?: ConfigSection;
  monitoring?: ConfigSection;
  uploads?: ConfigSection;
  features?: ConfigSection;
}

interface UseSystemConfigState {
  config: ConfigSection | null;
  sections: ConfigSection;
  loading: boolean;
  saving: boolean;
  error: string | null;
  validationResults: ConfigSection | null;
}

/** A section field as text. Missing and falsy values read as "". */
export function configText(section: ConfigSection | undefined, key: string): string {
  const value = section?.[key];
  return value === undefined || value === null || value === false || value === 0 ? "" : String(value);
}

/** A section field as a boolean flag. */
export function configBool(section: ConfigSection | undefined, key: string): boolean {
  return section?.[key] === true || section?.[key] === "true";
}

/** A section field as a number, or the fallback when it is not one. */
export function configNumber(
  section: ConfigSection | undefined,
  key: string,
  fallback: number
): number {
  const value = section?.[key];
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return fallback;
}

/** One named section, or an empty record when the backend has not sent it. */
export function sectionOf(sections: ConfigSection, name: string): ConfigSection {
  const value = sections[name];
  return isRecord(value) ? value : {};
}

/** A section field holding a string map (API keys, custom settings). */
export function configRecord(
  section: ConfigSection | undefined,
  key: string
): Record<string, string> {
  const value = section?.[key];
  const out: Record<string, string> = {};
  if (!isRecord(value)) return out;
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

/** `data.config` when the route answered with the documented shape. */
function configOf(data: unknown): ConfigSection | null {
  if (!isRecord(data)) return null;
  return isRecord(data.config) ? data.config : null;
}

function errorOf(data: unknown): string {
  if (!isRecord(data)) return "";
  return typeof data.error === "string" ? data.error : "";
}

export const useSystemConfig = () => {
  const [state, setState] = useState<UseSystemConfigState>({
    config: null,
    sections: {},
    loading: false,
    saving: false,
    error: null,
    validationResults: null,
  });

  // Load all configuration
  const loadConfig = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const { data, error } = await api.system.config.get();
      if (error) {
        throw new Error(edenMessage(error) || "Failed to load system configuration");
      }

      const config = configOf(data);
      if (!config) {
        throw new Error(errorOf(data) || "Failed to load configuration");
      }

      setState((prev) => ({ ...prev, config, sections: config, loading: false }));
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : "Unknown error",
        loading: false,
      }));
    }
  }, []);

  // Load specific section
  const loadSection = useCallback(async (section: string) => {
    setState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const { data, error } = await api.system.config({ section }).get();
      if (error) {
        throw new Error(edenMessage(error) || `Failed to load ${section} configuration`);
      }

      const config = configOf(data);
      if (!config) {
        throw new Error(errorOf(data) || "Failed to load section");
      }

      setState((prev) => ({
        ...prev,
        sections: { ...prev.sections, [section]: config },
        loading: false,
      }));
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : "Unknown error",
        loading: false,
      }));
    }
  }, []);

  // Update section
  const updateSection = useCallback(
    async (section: string, updates: Record<string, unknown>) => {
      setState((prev) => ({ ...prev, saving: true, error: null }));

      try {
        const { data, error } = await api.system.config({ section }).patch(updates);
        if (error) {
          throw new Error(edenMessage(error) || `Failed to update ${section}`);
        }

        const config = configOf(data);
        if (!config) {
          throw new Error(errorOf(data) || "Failed to update section");
        }

        setState((prev) => ({
          ...prev,
          sections: { ...prev.sections, [section]: config },
          saving: false,
        }));
        return true;
      } catch (error) {
        setState((prev) => ({
          ...prev,
          error: error instanceof Error ? error.message : "Unknown error",
          saving: false,
        }));
        return false;
      }
    },
    []
  );

  // Validate configuration
  const validate = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const { data, error } = await api.system.config.validate.post();
      if (error) {
        throw new Error(edenMessage(error) || "Failed to validate configuration");
      }
      if (!isRecord(data)) {
        throw new Error("Failed to validate configuration");
      }

      setState((prev) => ({
        ...prev,
        validationResults: isRecord(data.results) ? data.results : null,
        loading: false,
      }));
      return data.success === true;
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : "Unknown error",
        loading: false,
      }));
      return false;
    }
  }, []);

  // Get schema
  const getSchema = useCallback(async () => {
    try {
      const { data, error } = await api.system.config.schema.get();
      if (error) {
        throw new Error(edenMessage(error) || "Failed to load schema");
      }
      if (!isRecord(data)) return null;
      return Array.isArray(data.sections) ? data.sections : null;
    } catch (error) {
      console.error("Failed to get schema:", error);
      return null;
    }
  }, []);

  // Load on mount
  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  return {
    ...state,
    loadConfig,
    loadSection,
    updateSection,
    validate,
    getSchema,
  };
};
