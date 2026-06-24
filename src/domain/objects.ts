import type {
  BackendConfig as WireBackendConfig,
  FrontendConfig as WireFrontendConfig,
  Settings as WireSettings,
} from "@enviria/contracts";
import { ToasterToast } from "@/hooks/use-toast";

export type VectorizerField = {
  named_vector: string;
  vectorizer: string;
  model: string;
};

export type Vectorizer = {
  fields: {
    [key: string]: VectorizerField[];
  };
  global: VectorizerField;
};

export type Collection = {
  name: string;
  total: number;
  vectorizer: Vectorizer;
  processed: boolean;
  prompts: string[];
  metadata_json?: string | null;
};

/**
 * The flow-view wire types are not declared in the frontend.
 *
 * `GraphNode`, `GraphPayload` and `EdgePayload` describe what the backend emits
 * on the query socket, so they live in `@enviria/contracts` beside the TypeBox
 * schemas — import them from there. This file used to carry a second copy, and
 * it had drifted from the schema: it treated the optional `edge` fields as
 * required, which meant a frame the contract called valid was a type error here.
 */

export type ModelProvider = {
  [key: string]: Model;
};

export type Model = {
  name: string;
  api_keys: string[];
  speed: string;
  accuracy: string;
};

export type MetadataCollection = {
  /** collection field -> { source field -> display type } */
  mappings: Record<string, Record<string, string>>;
  field_display_types: Record<string, string>;
  fields: { [key: string]: MetadataField };
  length: number;
  summary: string;
  name: string;
  named_vectors: MetadataNamedVector[];
  vectorizer: MetadataVectorizer;
};

export type MetadataVectorizer = {
  vectorizer: string;
  model: string;
};

export type MetadataNamedVector = {
  source_properties: string[];
  enabled: boolean;
  vectorizer: string;
  model: string;
  description: string;
  name: string;
};

export type MetadataField = {
  range: [number, number];
  type: string;
  groups: { [key: string]: GroupMetadataField };
  mean: number;
  name: string;
  description: string;
  date_range: string[];
  date_mean: string;
  unique_count?: number;
  null_count?: number;
};

export type GroupMetadataField = {
  value: string;
  count: number;
};

export type Filter = {
  field: string;
  operator: string;
  value: string | number | boolean;
};

export type Toast = {
  collection_name: string;
  progress: number;
  startTime: number; // Add timestamp when analysis started
  currentMessage: string; // Store the current message from backend
  toast: {
    id: string;
    dismiss: () => void;
    update: (props: ToasterToast) => void;
  };
};

/**
 * The local endpoint the backend actually calls, and where each half came from.
 *
 * The panel shows this next to the tenant's own field because the two can
 * differ: a tenant that configured nothing still gets an endpoint, and the only
 * honest answer is the one in force together with where it came from.
 */
export type LocalEndpoint = {
  /** The normalised `/v1` base every local call is made at. */
  base: string;
  /** The chat-completions URL every local call is made at. */
  url: string;
  /** Whether the base came from the tenant, the environment, or the default. */
  source: "settings" | "environment" | "default";
  /** Whether the credential came from the tenant, the environment, or the default. */
  key_source: "settings" | "environment" | "default";
};

export type UserConfig = {
  backend: BackendConfig | null;
  frontend: FrontendConfig | null;
  /** The endpoint in force, as the backend reports it; absent when it reported none. */
  local_endpoint?: LocalEndpoint | null;
};

/**
 * The three configuration shapes come from `@enviria/contracts` — one declaration
 * for the wire format, shared with the backend that produces it. What is defined
 * here is the DECODED view the UI works with, derived from that wire type so a key
 * the backend adds or renames is a compile error instead of a silent absence.
 */

/** Fields whose `null` is meaningful to the UI ("fall back to the sibling default"). */
type NullableSetting =
  | "MODEL_API_BASE"
  | "LOCAL_MODEL_API_BASE"
  | "CLOUD_OCR_MODEL"
  | "LOCAL_OCR_MODEL"
  | "CLOUD_RERANK_MODEL"
  | "LOCAL_RERANK_MODEL";

/**
 * After `withDefaults` (`src/lib/queries/config.ts`) every key is copied from a
 * template whose strings are `""`, so a nullable string on the wire is a plain
 * string here — except the six where the template itself holds `null`.
 */
export type Settings = {
  [K in keyof WireSettings]: K extends NullableSetting
    ? WireSettings[K]
    : WireSettings[K] extends string | null
      ? string
      : WireSettings[K];
};

/** A draft has no id until the backend creates it. */
export type BackendConfig = Omit<WireBackendConfig, "id" | "settings"> & {
  id: string | null;
  settings: Settings;
};

export type FrontendConfig = WireFrontendConfig;

// For PATCHing collection metadata (matches backend schema)
export type PatchCollectionMetadataPayload = {
  named_vectors?: {
    name: string;
    enabled?: boolean;
    description?: string;
  }[];
  summary?: string;
  mappings?: Record<string, Record<string, string>>;
  field_display_types?: Record<string, string>;
  fields?: {
    name: string;
    description: string;
  }[];
};
