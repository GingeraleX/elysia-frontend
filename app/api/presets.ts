/**
 * Graph preset API client.
 *
 * Identity never travels in the URL: these endpoints read the Bearer token and
 * resolve the tenant server-side, so the same code works for a member, an
 * ADMIN and an OWNER (who targets a tenant with `?tenant_id=`).
 *
 * A guest without a token still gets a list — the tenant default — because the
 * backend serves it on purpose. The UI only offers the picker when there is
 * something to pick.
 */

import { host } from "@/app/components/host";

export interface PresetNode {
  id: string;
  name: string;
  description: string | null;
  instruction: string | null;
  is_branch: boolean;
  is_root: boolean;
}

export interface PresetGraph {
  nodes: Record<string, PresetNode>;
  edges: [string, string][];
}

export interface PresetSummary {
  id: string;
  name: string;
  is_default: boolean;
  schema_version: number;
  author_id: string;
  created_at: string;
  updated_at: string;
  node_count: number;
  edge_count: number;
  editable: boolean;
}

export interface PresetDetail extends Omit<PresetSummary, "node_count" | "edge_count"> {
  graph: PresetGraph;
}

/** Why the backend refused a graph, as a machine code plus a technical detail. */
export type PresetIssueCode =
  | "empty"
  | "too_large"
  | "invalid_node"
  | "invalid_edge"
  | "root_count"
  | "unknown_endpoint"
  | "incoming_to_root"
  | "duplicate_edge"
  | "multiple_parents"
  | "cycle"
  | "unreachable"
  | "branch_structure";

export interface PresetIssue {
  code: PresetIssueCode;
  detail: string;
}

export interface PresetListResult {
  presets: PresetSummary[];
  default_preset_id: string;
  scope: "full" | "default-only";
  tenant_id: string;
  error: string;
}

export interface PresetMutationResult {
  preset: PresetDetail | PresetSummary | null;
  error: string;
  issues: PresetIssue[];
  message: string;
}

export interface PresetTool {
  id: string;
  name: string;
  category: string;
  description: string;
  status: string;
  end: boolean;
  requires_collections: boolean;
  requires_web_search: boolean;
  available: boolean;
  outcomes: string[];
}

export const CANONICAL_PRESET_ID = "canonical";

function authHeaders(): HeadersInit {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function localeHeaders(): HeadersInit {
  const lang = typeof window !== "undefined" ? localStorage.getItem("language") : null;
  return lang ? { "Accept-Language": lang } : {};
}

const EMPTY_LIST: PresetListResult = {
  presets: [],
  default_preset_id: CANONICAL_PRESET_ID,
  scope: "default-only",
  tenant_id: "",
  error: "",
};

const EMPTY_MUTATION: PresetMutationResult = {
  preset: null,
  error: "",
  issues: [],
  message: "",
};

/** Body shape for the mutation endpoints. */
export interface PresetDraft {
  name: string;
  nodes: Record<string, PresetNode>;
  edges: [string, string][];
}

async function readJson<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function listPresets(tenantId?: string): Promise<PresetListResult> {
  try {
    const query = tenantId ? `?tenant_id=${encodeURIComponent(tenantId)}` : "";
    const response = await fetch(`${host}/presets${query}`, {
      method: "GET",
      headers: { ...authHeaders(), ...localeHeaders(), Pragma: "no-cache" },
    });
    const body = await readJson<PresetListResult>(response);
    if (!response.ok || !body) {
      return { ...EMPTY_LIST, error: `Preset list error ${response.status}` };
    }
    return body;
  } catch (error) {
    console.error("List presets error:", error);
    return { ...EMPTY_LIST, error: "Preset list failed" };
  }
}

export async function getPreset(
  presetId: string,
  tenantId?: string
): Promise<{ preset: PresetDetail | null; error: string; message: string }> {
  try {
    const query = tenantId ? `?tenant_id=${encodeURIComponent(tenantId)}` : "";
    const response = await fetch(`${host}/presets/${encodeURIComponent(presetId)}${query}`, {
      method: "GET",
      headers: { ...authHeaders(), ...localeHeaders(), Pragma: "no-cache" },
    });
    const body = await readJson<{ preset?: PresetDetail; error?: string; message?: string }>(
      response
    );
    if (!response.ok || !body?.preset) {
      return { preset: null, error: body?.error ?? `Preset error ${response.status}`, message: body?.message ?? "" };
    }
    return { preset: body.preset, error: "", message: "" };
  } catch (error) {
    console.error("Get preset error:", error);
    return { preset: null, error: "Preset fetch failed", message: "" };
  }
}

export async function createPreset(
  draft: PresetDraft & { is_default?: boolean }
): Promise<PresetMutationResult> {
  try {
    const response = await fetch(`${host}/presets`, {
      method: "POST",
      headers: { ...authHeaders(), ...localeHeaders() },
      body: JSON.stringify(draft),
    });
    const body = await readJson<PresetMutationResult>(response);
    if (!response.ok || !body) {
      return {
        ...EMPTY_MUTATION,
        error: body?.error ?? `Create preset error ${response.status}`,
        issues: body?.issues ?? [],
        message: body?.message ?? "",
      };
    }
    return body;
  } catch (error) {
    console.error("Create preset error:", error);
    return { ...EMPTY_MUTATION, error: "Create preset failed" };
  }
}

export async function updatePreset(
  presetId: string,
  patch: Partial<PresetDraft> & { is_default?: boolean; tenant_id?: string }
): Promise<PresetMutationResult> {
  try {
    const response = await fetch(`${host}/presets/${encodeURIComponent(presetId)}`, {
      method: "PUT",
      headers: { ...authHeaders(), ...localeHeaders() },
      body: JSON.stringify(patch),
    });
    const body = await readJson<PresetMutationResult>(response);
    if (!response.ok || !body) {
      return {
        ...EMPTY_MUTATION,
        error: body?.error ?? `Update preset error ${response.status}`,
        issues: body?.issues ?? [],
        message: body?.message ?? "",
      };
    }
    return body;
  } catch (error) {
    console.error("Update preset error:", error);
    return { ...EMPTY_MUTATION, error: "Update preset failed" };
  }
}

export async function deletePreset(presetId: string): Promise<{ error: string; message: string }> {
  try {
    const response = await fetch(`${host}/presets/${encodeURIComponent(presetId)}`, {
      method: "DELETE",
      headers: { ...authHeaders(), ...localeHeaders() },
    });
    if (!response.ok) {
      const body = await readJson<{ error?: string; message?: string }>(response);
      return { error: body?.error ?? `Delete preset error ${response.status}`, message: body?.message ?? "" };
    }
    return { error: "", message: "" };
  } catch (error) {
    console.error("Delete preset error:", error);
    return { error: "Delete preset failed", message: "" };
  }
}

export async function setDefaultPreset(
  presetId: string
): Promise<{ error: string; message: string }> {
  try {
    const response = await fetch(
      `${host}/presets/${encodeURIComponent(presetId)}/default`,
      { method: "POST", headers: { ...authHeaders(), ...localeHeaders() } }
    );
    if (!response.ok) {
      const body = await readJson<{ error?: string; message?: string }>(response);
      return { error: body?.error ?? `Set default error ${response.status}`, message: body?.message ?? "" };
    }
    return { error: "", message: "" };
  } catch (error) {
    console.error("Set default preset error:", error);
    return { error: "Set default failed", message: "" };
  }
}

/**
 * Authoring metadata: the tools this deployment runs. Declared users only —
 * a guest is served the default graph and never needs the catalogue.
 */
export async function listPresetTools(): Promise<{ tools: PresetTool[]; error: string }> {
  try {
    const response = await fetch(`${host}/presets/tools`, {
      method: "GET",
      headers: { ...authHeaders(), ...localeHeaders(), Pragma: "no-cache" },
    });
    const body = await readJson<{ tools?: PresetTool[]; error?: string }>(response);
    if (!response.ok || !body?.tools) {
      return { tools: [], error: body?.error ?? `Tool metadata error ${response.status}` };
    }
    return { tools: body.tools, error: "" };
  } catch (error) {
    console.error("List preset tools error:", error);
    return { tools: [], error: "Tool metadata failed" };
  }
}
