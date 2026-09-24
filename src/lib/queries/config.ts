/**
 * Decoders for the flat configuration payloads.
 *
 * `Settings`, `BackendConfig` and `FrontendConfig` are flat key/value shapes with
 * around forty keys each, and the API clients used to hand them over with
 * `data as unknown as ConfigPayload`. That asserted the shape: a key the backend
 * stopped sending, or started sending as a string where a number was declared,
 * arrived as-is and failed somewhere in a form.
 *
 * `withDefaults` copies only keys that exist in the template AND arrive with the
 * same primitive kind, so the result always has the declared shape. The one
 * assertion in it is guarded by `typeof` and cannot change a value's kind.
 */

import type {
  BackendConfig,
  GroupMetadataField,
  LocalEndpoint,
  MetadataField,
  Model,
  FrontendConfig,
  MetadataCollection,
  MetadataNamedVector,
  ModelProvider,
  Settings,
} from "@/domain/objects";
import { RAW_AUDIT_TTL_DEFAULT_MINUTES } from "@enviria/contracts";
import { bool, list, mapOf, maybeOneOf, nullableStr, num, rec, str, strArray } from "./narrow";
import { isRecord } from "./eden";

/**
 * Start every key from `template` and take the incoming value only when it is the
 * same kind of primitive. `API_KEYS` and other nested objects are merged shallowly.
 */
function withDefaults<T extends Record<string, unknown>>(template: T, value: unknown): T {
  const source = rec(value);
  const out: Record<string, unknown> = { ...template };
  for (const key of Object.keys(template)) {
    const incoming = source[key];
    if (incoming === undefined) continue;
    const fallback = template[key];
    if (isRecord(fallback)) {
      if (isRecord(incoming)) out[key] = { ...fallback, ...incoming };
      continue;
    }
    // A null template means "the tenant chose nothing yet", so a string is what
    // the tenant chose and has to survive. Dropping it made the pickers for
    // the OCR and re-ranker models read "off" whatever the tenant had saved.
    if (fallback === null) {
      if (incoming === null || typeof incoming === "string") out[key] = incoming;
      continue;
    }
    // Same primitive kind only: a string never becomes a number or a boolean.
    if (typeof incoming === typeof fallback) out[key] = incoming;
  }
  return out as T;
}

/** The defaults the UI assumes when a config has never been saved. */
export const EMPTY_SETTINGS: Settings = {
  API_KEYS: {},
  BASE_MODEL: "",
  BASE_PROVIDER: "",
  COMPLEX_MODEL: "",
  COMPLEX_PROVIDER: "",
  CLOUD_BASE_PROVIDER: "",
  CLOUD_BASE_MODEL: "",
  CLOUD_COMPLEX_PROVIDER: "",
  CLOUD_COMPLEX_MODEL: "",
  LOCAL_BASE_PROVIDER: "",
  LOCAL_BASE_MODEL: "",
  LOCAL_COMPLEX_PROVIDER: "",
  LOCAL_COMPLEX_MODEL: "",
  LOCAL_MODEL_API_BASE: null,
  CLOUD_EMBED_PROVIDER: "",
  CLOUD_EMBED_MODEL: "",
  LOCAL_EMBED_PROVIDER: "",
  LOCAL_EMBED_MODEL: "",
  CLOUD_OCR_MODEL: null,
  LOCAL_OCR_MODEL: null,
  // The re-ranker is opt-in: it costs one extra call per collection per turn,
  // so null means the search order stands.
  CLOUD_RERANK_MODEL: null,
  LOCAL_RERANK_MODEL: null,
  PROCESSING_MODE: "cloud",
  // The sidebar's local/cloud switch is shown unless the tenant turns it off.
  // The template has to carry the key, or the decoder would drop the tenant's
  // saved value and the toggle would always read "on".
  SHOW_MODE_SWITCH: true,
  LOGGING_LEVEL: "info",
  LOGGING_LEVEL_INT: 0,
  MODEL_API_BASE: null,
  SETTINGS_ID: "",
  USE_FEEDBACK: true,
  WCD_API_KEY: "",
  WCD_URL: "",
  WEAVIATE_IS_LOCAL: true,
  LOCAL_WEAVIATE_GRPC_PORT: 50051,
  LOCAL_WEAVIATE_PORT: 8080,
  WEAVIATE_IS_CUSTOM: false,
  CUSTOM_HTTP_HOST: "",
  CUSTOM_HTTP_PORT: 8080,
  CUSTOM_HTTP_SECURE: false,
  CUSTOM_GRPC_HOST: "",
  CUSTOM_GRPC_PORT: 50051,
  CUSTOM_GRPC_SECURE: false,
  // Thinking capture is opt-in: it costs tokens and latency, and the raw chain
  // of thought can hold the tenant's own documents. The backend defaults both
  // to false, and the template used to omit them, so the decoder silently
  // dropped them from every config it built.
  BASE_USE_REASONING: false,
  COMPLEX_USE_REASONING: false,
  // The raw-turn audit is a tenant capability, off unless the tenant turns it
  // on. The template used to omit it, so the decoder dropped it from every
  // config it built and the toggle in the agent section always read "off",
  // whatever the tenant had saved.
  RAW_AUDIT_ENABLED: false,
  // The retention the backend applies when the tenant saved none. The template
  // has to carry the key, or the decoder drops the tenant's saved value and the
  // field always shows the default.
  RAW_AUDIT_TTL_MINUTES: RAW_AUDIT_TTL_DEFAULT_MINUTES,
  // The self-reflection costs one model call per turn, so it is off unless the
  // tenant turns it on. The template used to omit it, so the decoder dropped it
  // from every config it built and the toggle always read "off".
  REFLECTION_ENABLED: false,
  // Recall across the reader's other conversations is opt-in: the narrow scope
  // is the default, and widening it is the reader's choice. The template used to
  // omit it, so the decoder dropped it and both toggles always read "off".
  CROSS_SESSION_RECALL: false,
};

export const EMPTY_FRONTEND_CONFIG: FrontendConfig = {
  save_trees_to_weaviate: true,
  save_configs_to_weaviate: true,
  tree_timeout: 100_000,
  client_timeout: 300_000,
  save_location_weaviate_is_local: true,
  save_location_wcd_url: "",
  save_location_wcd_api_key: "",
  save_location_local_weaviate_grpc_port: 50051,
  save_location_local_weaviate_port: 8080,
  save_location_weaviate_is_custom: false,
  save_location_custom_http_host: "",
  save_location_custom_http_port: 8080,
  save_location_custom_http_secure: false,
  save_location_custom_grpc_host: "",
  save_location_custom_grpc_port: 50051,
  save_location_custom_grpc_secure: false,
};

export function asSettings(value: unknown): Settings {
  return withDefaults(EMPTY_SETTINGS, value);
}

export function asFrontendConfig(value: unknown): FrontendConfig | null {
  if (!isRecord(value)) return null;
  return withDefaults(EMPTY_FRONTEND_CONFIG, value);
}

/** A backend config (agent behaviour + its settings), or null when absent. */
export function asBackendConfig(value: unknown): BackendConfig | null {
  if (!isRecord(value)) return null;
  return {
    name: str(value.name),
    style: str(value.style),
    agent_description: str(value.agent_description),
    end_goal: str(value.end_goal),
    branch_initialisation: str(value.branch_initialisation),
    id: nullableStr(value.id),
    settings: asSettings(value.settings),
  };
}

/** Where the backend resolved a value from. */
const ENDPOINT_SOURCES = ["settings", "environment", "default"] as const;

/**
 * The endpoint the backend reports as in force, or null when it reported none.
 *
 * An unrecognised provenance is dropped rather than guessed: a source the panel
 * cannot name is a source it must not display as if it knew it.
 */
export function asLocalEndpoint(value: unknown): LocalEndpoint | null {
  if (!isRecord(value)) return null;
  const source = maybeOneOf(value.source, ENDPOINT_SOURCES);
  const keySource = maybeOneOf(value.key_source, ENDPOINT_SOURCES);
  if (!source || !keySource) return null;
  return { base: str(value.base), url: str(value.url), source, key_source: keySource };
}

function asModel(value: unknown): Model | null {
  if (!isRecord(value)) return null;
  return {
    name: str(value.name),
    api_keys: strArray(value.api_keys),
    speed: str(value.speed),
    accuracy: str(value.accuracy),
  };
}

/** One provider: its models, keyed by the id the picker submits. */
function asModelProvider(value: unknown): ModelProvider | null {
  if (!isRecord(value)) return null;
  return mapOf(value, asModel);
}

/** `models` from /user/config: provider -> model -> Model. */
export function asModelProviders(value: unknown): Record<string, ModelProvider> {
  return mapOf(value, asModelProvider);
}

function asNamedVector(value: unknown): MetadataNamedVector | null {
  if (!isRecord(value)) return null;
  return {
    name: str(value.name),
    source_properties: strArray(value.source_properties),
    enabled: bool(value.enabled, true),
    vectorizer: str(value.vectorizer),
    model: str(value.model),
    description: str(value.description),
  };
}

function asGroup(value: unknown): GroupMetadataField | null {
  if (!isRecord(value)) return null;
  return { value: str(value.value), count: num(value.count) };
}

function asMetadataField(value: unknown): MetadataField | null {
  if (!isRecord(value)) return null;
  const range = Array.isArray(value.range) && value.range.length === 2 ? value.range : [0, 0];
  return {
    range: [num(range[0]), num(range[1])],
    type: str(value.type),
    groups: mapOf(value.groups, asGroup),
    mean: num(value.mean),
    name: str(value.name),
    description: str(value.description),
    date_range: strArray(value.date_range),
    date_mean: str(value.date_mean),
    unique_count: typeof value.unique_count === "number" ? value.unique_count : undefined,
    null_count: typeof value.null_count === "number" ? value.null_count : undefined,
  };
}

/** Collection metadata as the explorer edits it. */
export function asMetadataCollection(value: unknown): MetadataCollection | null {
  if (!isRecord(value)) return null;
  const vectorizer = rec(value.vectorizer);
  return {
    name: str(value.name),
    summary: str(value.summary),
    length: num(value.length),
    mappings: mapOf(value.mappings, (group) => (isRecord(group) ? withStringValues(group) : null)),
    field_display_types: mapOf(value.field_display_types, (type) =>
      typeof type === "string" ? type : null,
    ),
    fields: mapOf(value.fields, asMetadataField),
    named_vectors: list(value.named_vectors, asNamedVector),
    vectorizer: { vectorizer: str(vectorizer.vectorizer), model: str(vectorizer.model) },
  };
}

function withStringValues(value: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(value)) if (typeof item === "string") out[key] = item;
  return out;
}
