/**
 * Static guest configuration — shipped with the frontend bundle.
 *
 * When a user enters guest mode the Settings page uses these values
 * immediately, without any backend call.  This guarantees the page
 * renders instantly even when the backend is unreachable.
 *
 * The defaults mirror `backend/src/config/defaults.ts` so they stay
 * in sync with what a freshly-registered user would receive.
 */

import type { UserConfig, BackendConfig, FrontendConfig, Settings } from "@/domain/objects";
import type { ConfigListEntry, CorrectSettings } from "@/domain/payloads";

// ── Settings ────────────────────────────────────────────────────────────────

const GUEST_SETTINGS: Settings = {
  API_KEYS: {},

  // Active model — Arcanode is our own gateway, "auto" lets it pick the upstream
  BASE_MODEL: "auto",
  BASE_PROVIDER: "arcanode",
  COMPLEX_MODEL: "auto",
  COMPLEX_PROVIDER: "arcanode",

  // Cloud
  CLOUD_BASE_PROVIDER: "arcanode",
  CLOUD_BASE_MODEL: "auto",
  CLOUD_COMPLEX_PROVIDER: "arcanode",
  CLOUD_COMPLEX_MODEL: "auto",

  // Local / Offline
  LOCAL_BASE_PROVIDER: "local",
  LOCAL_BASE_MODEL: "gemini-1.5-flash",
  LOCAL_COMPLEX_PROVIDER: "local",
  LOCAL_COMPLEX_MODEL: "gemini-2.5-pro",
  // The default local endpoint: the gatekeeper door, the same one the backend
  // falls back to (see `domain/config/defaults.ts` on the server). The old
  // :8090 temp_router does not exist on any deployment.
  LOCAL_MODEL_API_BASE: "http://127.0.0.1:8189/v1",

  // Ingestion / Embedding
  CLOUD_EMBED_PROVIDER: "gemini",
  CLOUD_EMBED_MODEL: "gemini-embedding-001",
  LOCAL_EMBED_PROVIDER: "xenova",
  LOCAL_EMBED_MODEL: "Xenova/all-MiniLM-L6-v2",
  CLOUD_OCR_MODEL: null,
  LOCAL_OCR_MODEL: null,
  // The re-ranker is opt-in, and a guest has no tenant to turn it on for.
  CLOUD_RERANK_MODEL: null,
  LOCAL_RERANK_MODEL: null,

  // Processing mode
  PROCESSING_MODE: "cloud",
  // A guest has no tenancy to hide the switch from, and never gets one in the
  // sidebar anyway.
  SHOW_MODE_SWITCH: true,
  LOGGING_LEVEL: "INFO",
  LOGGING_LEVEL_INT: 20,
  MODEL_API_BASE: null,
  SETTINGS_ID: "guest-default",
  USE_FEEDBACK: false,

  // Weaviate (local dev defaults)
  WCD_URL: "",
  WCD_API_KEY: "",
  WEAVIATE_IS_LOCAL: true,
  LOCAL_WEAVIATE_PORT: 8080,
  LOCAL_WEAVIATE_GRPC_PORT: 50051,
  WEAVIATE_IS_CUSTOM: false,
  CUSTOM_HTTP_HOST: "",
  CUSTOM_HTTP_PORT: 80,
  CUSTOM_HTTP_SECURE: false,
  CUSTOM_GRPC_HOST: "",
  CUSTOM_GRPC_PORT: 50051,
  CUSTOM_GRPC_SECURE: false,
  // Thinking capture is opt-in; the backend defaults both to false. Omitting
  // them here would make the guest template a different shape from a real
  // config.
  BASE_USE_REASONING: false,
  COMPLEX_USE_REASONING: false,
  // The raw-turn audit and the self-reflection are tenant capabilities: both
  // are off unless the tenant turns them on, and a guest has no tenant to turn
  // them on for.
  RAW_AUDIT_ENABLED: false,
  REFLECTION_ENABLED: false,
  // A guest has one conversation and no account to recall across, so the wider
  // scope stays off.
  CROSS_SESSION_RECALL: false,
};

// ── Backend config ──────────────────────────────────────────────────────────

const GUEST_BACKEND: BackendConfig = {
  id: "guest-default",
  name: "Guest Configuration",
  style: "Informative, polite and friendly.",
  agent_description:
    "You search and query Weaviate to satisfy the user's query, providing a concise summary of the results.",
  end_goal:
    "You have satisfied the user's query, and provided a concise summary of the results. " +
    "Or, you have exhausted all options available, or asked the user for clarification.",
  branch_initialisation: "one_branch",
  settings: GUEST_SETTINGS,
};

// ── Frontend config ─────────────────────────────────────────────────────────

const GUEST_FRONTEND: FrontendConfig = {
  save_trees_to_weaviate: true,
  save_configs_to_weaviate: true,
  tree_timeout: 100_000,
  client_timeout: 300_000,
  save_location_weaviate_is_local: true,
  save_location_weaviate_is_custom: false,
  save_location_wcd_url: "",
  save_location_wcd_api_key: "",
  save_location_local_weaviate_port: 8080,
  save_location_local_weaviate_grpc_port: 50051,
  save_location_custom_http_host: "",
  save_location_custom_http_port: 80,
  save_location_custom_http_secure: false,
  save_location_custom_grpc_host: "",
  save_location_custom_grpc_port: 50051,
  save_location_custom_grpc_secure: false,
};

// ── Public exports ──────────────────────────────────────────────────────────

/** Complete UserConfig used by guest mode — no backend call required. */
export const GUEST_USER_CONFIG: UserConfig = {
  backend: GUEST_BACKEND,
  frontend: GUEST_FRONTEND,
};

/** Synthetic config-list entry so the sidebar renders one item. */
export const GUEST_CONFIG_LIST_ENTRY: ConfigListEntry = {
  config_id: "guest-default",
  name: "Guest Configuration",
  last_update_time: new Date().toISOString(),
  default: true,
};

/** Correct-settings evaluation matching backend `checkSettings()`. */
export const GUEST_CORRECT_SETTINGS: CorrectSettings = {
  base_model: true,
  base_provider: true,
  complex_model: true,
  complex_provider: true,
  wcd_url: true, // WEAVIATE_IS_LOCAL = true
  wcd_api_key: true, // WEAVIATE_IS_LOCAL = true
};
