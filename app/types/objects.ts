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
 * One node of the flow-view graph. Mirrors `GraphNode` in the backend's
 * `services/turnGraph.ts`. `description` carries the authored tool docstring;
 * decision reasoning is never stored here — it rides on the traversal edges.
 */
export type GraphNode = {
  id: string;
  name: string;
  description: string | null;
  instruction: string | null;
  is_branch: boolean;
  is_root: boolean;
};

/**
 * The complete available graph for a turn: every node the agent could reach
 * plus the structural edges between them. Emitted once per turn (`graph`) and
 * persisted with it, so a reloaded conversation lays out the same picture.
 */
export type GraphPayload = {
  nodes: { [key: string]: GraphNode };
  edges: [string, string][];
};

/**
 * One traversal hop (`edge`). The reasoning for the decision rides here, never
 * on a node. `reset_tree` is true only on the first edge of a turn; `tree_index`
 * tags the turn the hop belongs to.
 */
export type EdgePayload = {
  from: string;
  to: string;
  reasoning: string;
  tree_index: number;
  reset_tree: boolean;
};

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
  mappings: { [key: string]: { [key: string]: [key: string] } };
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

export type UserConfig = {
  backend: BackendConfig | null;
  frontend: FrontendConfig | null;
};

export type BackendConfig = {
  name: string;
  style: string;
  agent_description: string;
  end_goal: string;
  branch_initialisation: string;
  id: string | null;
  settings: Settings;
};

export type FrontendConfig = {
  save_trees_to_weaviate: boolean;
  save_configs_to_weaviate: boolean;
  tree_timeout: number;
  client_timeout: number;
  save_location_weaviate_is_local: boolean;
  save_location_wcd_url: string;
  save_location_wcd_api_key: string;
  save_location_local_weaviate_grpc_port: number;
  save_location_local_weaviate_port: number;

  // Support for Custom Weaviate Connections added in 0.2.5
  save_location_weaviate_is_custom: boolean;
  save_location_custom_http_host: string;
  save_location_custom_http_port: number;
  save_location_custom_http_secure: boolean;
  save_location_custom_grpc_host: string;
  save_location_custom_grpc_port: number;
  save_location_custom_grpc_secure: boolean;
};

export type Settings = {
  API_KEYS: {
    [key: string]: string;
  };
  // Active model (reflects the current mode)
  BASE_MODEL: string;
  BASE_PROVIDER: string;
  COMPLEX_MODEL: string;
  COMPLEX_PROVIDER: string;
  // Per-mode model config — Cloud
  CLOUD_BASE_PROVIDER: string;
  CLOUD_BASE_MODEL: string;
  CLOUD_COMPLEX_PROVIDER: string;
  CLOUD_COMPLEX_MODEL: string;
  // Per-mode model config — Local / Offline
  LOCAL_BASE_PROVIDER: string;
  LOCAL_BASE_MODEL: string;
  LOCAL_COMPLEX_PROVIDER: string;
  LOCAL_COMPLEX_MODEL: string;
  LOCAL_MODEL_API_BASE: string | null;
  // Ingestion / Embedding models (set-and-forget in config, not per-import)
  CLOUD_EMBED_PROVIDER: string;
  CLOUD_EMBED_MODEL: string;
  LOCAL_EMBED_PROVIDER: string;
  LOCAL_EMBED_MODEL: string;
  /** Cloud OCR/extraction model alias — null = use CLOUD_COMPLEX_MODEL */
  CLOUD_OCR_MODEL: string | null;
  /** Local OCR model alias — null = use LOCAL_COMPLEX_MODEL (Qwen 9B) */
  LOCAL_OCR_MODEL: string | null;
  // ── Local inference tuning (optional — fall back to model catalog defaults) ──
  LOCAL_GPU_MEM_GB?: number;          // total GPU/RAM for VRAM chart (default 16)
  LOCAL_FLASH_TEMPERATURE?: number;   // Flash slot temperature (default from catalog)
  LOCAL_BRAIN_TEMPERATURE?: number;   // Brain slot temperature
  LOCAL_OCR_TEMPERATURE?: number;     // OCR slot temperature
  LOCAL_FLASH_CTX?: number;           // Flash context window override
  LOCAL_BRAIN_CTX?: number;           // Brain context window override
  LOCAL_OCR_CTX?: number;             // OCR context window override
  // Processing mode
  PROCESSING_MODE: "cloud" | "local";
  LOGGING_LEVEL: string;
  LOGGING_LEVEL_INT: number;
  MODEL_API_BASE: string | null;
  SETTINGS_ID: string;
  USE_FEEDBACK: boolean;
  WCD_API_KEY: string;
  WCD_URL: string;
  WEAVIATE_IS_LOCAL: boolean;
  LOCAL_WEAVIATE_GRPC_PORT: number;
  LOCAL_WEAVIATE_PORT: number;

  // Support for Custom Weaviate Connections added in 0.2.5
  WEAVIATE_IS_CUSTOM: boolean;
  CUSTOM_HTTP_HOST: string;
  CUSTOM_HTTP_PORT: number;
  CUSTOM_HTTP_SECURE: boolean;
  CUSTOM_GRPC_HOST: string;
  CUSTOM_GRPC_PORT: number;
  CUSTOM_GRPC_SECURE: boolean;
};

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
