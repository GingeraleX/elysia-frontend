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

/* ── Decoders ────────────────────────────────────────────────────────────────
 * The routes answer JSON, so every field below is read defensively. These replace
 * `data as unknown as Preset…`, which asserted the shape and then let a renamed
 * field surface as `undefined` in the picker.
 */

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function nullableStr(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function bool(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asNode(value: unknown): PresetNode | null {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  if (!id) return null;
  return {
    id,
    name: str(value.name),
    description: nullableStr(value.description),
    instruction: nullableStr(value.instruction),
    is_branch: bool(value.is_branch),
    is_root: bool(value.is_root),
  };
}

/** An edge is a two-string tuple or it is not an edge. */
function asEdge(value: unknown): [string, string] | null {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const [from, to] = value;
  return typeof from === "string" && typeof to === "string" ? [from, to] : null;
}

function asGraph(value: unknown): PresetGraph {
  const nodes: Record<string, PresetNode> = {};
  if (isRecord(value) && isRecord(value.nodes)) {
    for (const [key, raw] of Object.entries(value.nodes)) {
      const node = asNode(raw);
      if (node) nodes[key] = node;
    }
  }
  const edges =
    isRecord(value) && Array.isArray(value.edges)
      ? value.edges.map(asEdge).filter((edge): edge is [string, string] => edge !== null)
      : [];
  return { nodes, edges };
}

export function asPresetSummary(value: unknown): PresetSummary {
  const record = isRecord(value) ? value : {};
  return {
    id: str(record.id),
    name: str(record.name),
    is_default: bool(record.is_default),
    schema_version: num(record.schema_version),
    author_id: str(record.author_id),
    created_at: str(record.created_at),
    updated_at: str(record.updated_at),
    node_count: num(record.node_count),
    edge_count: num(record.edge_count),
    editable: bool(record.editable),
  };
}

export function asPresetDetail(value: unknown): PresetDetail {
  const record = isRecord(value) ? value : {};
  const summary = asPresetSummary(record);
  const { node_count: _nodeCount, edge_count: _edgeCount, ...rest } = summary;
  return { ...rest, graph: asGraph(record.graph) };
}

export function asPresetTool(value: unknown): PresetTool {
  const record = isRecord(value) ? value : {};
  return {
    id: str(record.id),
    name: str(record.name),
    category: str(record.category),
    description: str(record.description),
    status: str(record.status),
    end: bool(record.end),
    requires_collections: bool(record.requires_collections),
    requires_web_search: bool(record.requires_web_search),
    available: bool(record.available),
    outcomes: Array.isArray(record.outcomes)
      ? record.outcomes.filter((item): item is string => typeof item === "string")
      : [],
  };
}

const ISSUE_CODES: readonly PresetIssueCode[] = [
  "empty",
  "too_large",
  "invalid_node",
  "invalid_edge",
  "root_count",
  "unknown_endpoint",
  "incoming_to_root",
  "duplicate_edge",
  "multiple_parents",
  "cycle",
  "unreachable",
  "branch_structure",
];

function asIssues(value: unknown): PresetIssue[] {
  if (!Array.isArray(value)) return [];
  const issues: PresetIssue[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const code = ISSUE_CODES.find((candidate) => candidate === item.code);
    if (code) issues.push({ code, detail: str(item.detail) });
  }
  return issues;
}

export const CANONICAL_PRESET_ID = "canonical";

function authHeaders(): HeadersInit {
  const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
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
  return {
    presets: data.presets.map(asPresetSummary),
    default_preset_id:
      typeof data.default_preset_id === "string" ? data.default_preset_id : CANONICAL_PRESET_ID,
    scope: data.scope === "full" ? "full" : "default-only",
    tenant_id: typeof data.tenant_id === "string" ? data.tenant_id : "",
    error: "",
  };
}

export async function getPreset(
  presetId: string,
  tenantId?: string,
): Promise<{ preset: PresetDetail | null; error: string; message: string }> {
  const { data, error } = await api.presets({ id: presetId }).get({
    headers: { ...authHeaders(), ...localeHeaders() },
    ...(tenantId ? { query: { tenant_id: tenantId } } : {}),
  });
  if (error) {
    return { preset: null, error: asApiError(error).message, message: "" };
  }
  const body: Record<string, unknown> = isRecord(data) ? (data as Record<string, unknown>) : {};
  if (!isRecord(body.preset)) {
    return {
      preset: null,
      error: typeof body.error === "string" ? body.error : "Preset fetch failed",
      message: typeof body.message === "string" ? body.message : "",
    };
  }
  return {
    preset: asPresetDetail(body.preset),
    error: "",
    message: "",
  };
}

export async function createPreset(
  draft: PresetDraft & { is_default?: boolean },
): Promise<PresetMutationResult> {
  const { data, error } = await api.presets.post(draft, {
    headers: { ...authHeaders(), ...localeHeaders() },
  });
  return mutationResult(data, error, "Create preset failed");
}

export async function updatePreset(
  presetId: string,
  patch: Partial<PresetDraft> & { is_default?: boolean; tenant_id?: string },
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
  presetId: string,
): Promise<{ error: string; message: string }> {
  const { error } = await api
    .presets({ id: presetId })
    .default.post({}, { headers: { ...authHeaders(), ...localeHeaders() } });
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
  return { tools: data.tools.map(asPresetTool), error: "" };
}

/** Shared shape for the two writes: a refusal keeps its machine code. */
function mutationResult(data: unknown, error: unknown, fallback: string): PresetMutationResult {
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
  return {
    preset: isRecord(data.preset)
      ? "graph" in data.preset
        ? asPresetDetail(data.preset)
        : asPresetSummary(data.preset)
      : null,
    error: "",
    issues: asIssues(data.issues),
    message: typeof data.message === "string" ? data.message : "",
  };
}
