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

import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";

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

export async function listPresets(tenantId?: string): Promise<PresetListResult> {
  const { data, error } = await api.presets.get({
    headers: { ...authHeaders(), ...localeHeaders() },
    ...(tenantId ? { query: { tenant_id: tenantId } } : {}),
  });
  if (error) return { ...EMPTY_LIST, error: asApiError(error).message };
  if (!isRecord(data) || !Array.isArray(data.presets)) {
    return { ...EMPTY_LIST, error: "Malformed preset list" };
  }
  return data as unknown as PresetListResult;
}

export async function getPreset(
  presetId: string,
  tenantId?: string
): Promise<{ preset: PresetDetail | null; error: string; message: string }> {
  const { data, error } = await api.presets({ id: presetId }).get({
    headers: { ...authHeaders(), ...localeHeaders() },
    ...(tenantId ? { query: { tenant_id: tenantId } } : {}),
  });
  if (error) {
    return { preset: null, error: asApiError(error).message, message: "" };
  }
  const body: Record<string, unknown> = isRecord(data)
    ? (data as Record<string, unknown>)
    : {};
  if (!isRecord(body.preset)) {
    return {
      preset: null,
      error: typeof body.error === "string" ? body.error : "Preset fetch failed",
      message: typeof body.message === "string" ? body.message : "",
    };
  }
  return {
    preset: body.preset as unknown as PresetDetail,
    error: "",
    message: "",
  };
}

export async function createPreset(
  draft: PresetDraft & { is_default?: boolean }
): Promise<PresetMutationResult> {
  const { data, error } = await api.presets.post(draft, {
    headers: { ...authHeaders(), ...localeHeaders() },
  });
  return mutationResult(data, error, "Create preset failed");
}

export async function updatePreset(
  presetId: string,
  patch: Partial<PresetDraft> & { is_default?: boolean; tenant_id?: string }
): Promise<PresetMutationResult> {
  const { data, error } = await api.presets({ id: presetId }).put(patch, {
    headers: { ...authHeaders(), ...localeHeaders() },
  });
  return mutationResult(data, error, "Update preset failed");
}

export async function deletePreset(presetId: string): Promise<{ error: string; message: string }> {
  const { error } = await api.presets({ id: presetId }).delete({
    headers: { ...authHeaders(), ...localeHeaders() },
  });
  if (error) return { error: asApiError(error).message, message: "" };
  return { error: "", message: "" };
}

export async function setDefaultPreset(
  presetId: string
): Promise<{ error: string; message: string }> {
  const { error } = await api.presets({ id: presetId }).default.post(
    {},
    { headers: { ...authHeaders(), ...localeHeaders() } }
  );
  if (error) return { error: asApiError(error).message, message: "" };
  return { error: "", message: "" };
}

/**
 * Authoring metadata: the tools this deployment runs. Declared users only —
 * a guest is served the default graph and never needs the catalogue.
 */
export async function listPresetTools(): Promise<{ tools: PresetTool[]; error: string }> {
  const { data, error } = await api.presets.tools.get({
    headers: { ...authHeaders(), ...localeHeaders() },
  });
  if (error) return { tools: [], error: asApiError(error).message };
  if (!isRecord(data) || !Array.isArray(data.tools)) {
    return { tools: [], error: "Malformed tool metadata" };
  }
  return { tools: data.tools as unknown as PresetTool[], error: "" };
}

/** Shared shape for the two writes: a refusal keeps its machine code. */
function mutationResult(
  data: unknown,
  error: unknown,
  fallback: string
): PresetMutationResult {
  if (error) {
    const body = isRecord((error as { value?: unknown }).value)
      ? ((error as { value?: unknown }).value as Record<string, unknown>)
      : {};
    return {
      ...EMPTY_MUTATION,
      error: typeof body.error === "string" ? body.error : asApiError(error).message,
      issues: Array.isArray(body.issues) ? (body.issues as PresetIssue[]) : [],
      message: typeof body.message === "string" ? body.message : "",
    };
  }
  if (!isRecord(data)) return { ...EMPTY_MUTATION, error: fallback };
  return data as unknown as PresetMutationResult;
}
