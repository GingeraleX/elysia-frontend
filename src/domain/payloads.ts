import type { GraphPayload } from "@enviria/contracts";
import {
  Collection,
  BackendConfig,
  FrontendConfig,
  LocalEndpoint,
  MetadataCollection,
  ModelProvider,
} from "@/domain/objects";
import { RebuildEntry } from "./chat";

export type BasePayload = {
  error?: string | null;
};

export type CollectionPayload = BasePayload & {
  collections: Collection[];
};

export type GraphInitPayload = BasePayload & {
  conversation_id: string;
  /** The canonical available graph for a fresh conversation, or null on error. */
  graph: GraphPayload | null;
  /** Which graph preset produced it (canonical until tenant presets land). */
  preset_id?: string;
};

export type UserInitPayload = BasePayload & {
  user_exists: boolean;
  config: BackendConfig | null;
  frontend_config: FrontendConfig | null;
  correct_settings: CorrectSettings;
};

export type CorrectSettings = {
  base_model: boolean;
  base_provider: boolean;
  complex_model: boolean;
  complex_provider: boolean;
  wcd_url: boolean;
  wcd_api_key: boolean;
};

export type MetadataPayload = BasePayload & {
  metadata: MetadataCollection;
};

export type CollectionDataPayload = BasePayload & {
  properties: { [key: string]: string };

  items: Record<string, unknown>[];
};

export type ModelsPayload = BasePayload & {
  models: { [key: string]: ModelProvider };
};

/**
 * One page of the sidebar's history.
 *
 * `total` is the whole history, not this page of it: it is what tells the
 * sidebar there is more to read. The list used to arrive unbounded and the
 * store answered with its own default page, so a conversation past that page
 * was written and never shown.
 */
export type SavedConversationPayload = BasePayload & {
  trees: { [key: string]: SavedTreeData | null };
  total: number;
  limit: number;
  offset: number;
};

export type SavedTreeData = {
  title: string;
  last_update_time: string;
};

export type ConversationPayload = BasePayload & {
  /**
   * The persisted transcript, as the backend wrote it.
   *
   * Not `Message[]`: the route answers with the compact role turns the backend
   * persists, and the replay reader is what turns them back into messages.
   */
  rebuild: RebuildEntry[];
  /**
   * The ratings the reader cast on this conversation's turns, by query id.
   *
   * A rating is stored with the turn it was cast on, so the transcript read
   * carries it back: a reloaded chat that shows no rating on an answer the
   * reader rated is a chat that lost their vote.
   */
  feedback: Record<string, number>;
};

export type ConfigListPayload = BasePayload & {
  configs: ConfigListEntry[];
  warnings: string[];
};

export type ConfigListEntry = {
  config_id: string;
  name: string;
  last_update_time: string;
  default: boolean;
};

export type ConfigPayload = BasePayload & {
  config: BackendConfig | null;
  frontend_config: FrontendConfig | null;
  /** The local endpoint in force, and where it came from; absent when not reported. */
  local_endpoint?: LocalEndpoint | null;
  warnings: string[];
};

export type TreeConfigPayload = BasePayload & {
  config: BackendConfig | null;
  /** True when the conversation overrides the agent configuration from Settings. */
  overridden?: boolean;
};

export type MappingTypesPayload = BasePayload & {
  mapping_types: MappingType[];
};

export type MappingType = {
  name: string;
  description: string;
  fields: { [key: string]: string };
};
