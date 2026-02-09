import {
  Collection,
  GraphPayload,
  BackendConfig,
  FrontendConfig,
  MetadataCollection,
  ModelProvider,
} from "@/app/types/objects";
import { Message } from "./chat";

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
  /* eslint-disable @typescript-eslint/no-explicit-any */
  items: { [key: string]: any }[];
};

export type ModelsPayload = BasePayload & {
  models: { [key: string]: ModelProvider };
};

export type SavedConversationPayload = BasePayload & {
  trees: { [key: string]: SavedTreeData | null };
};

export type SavedTreeData = {
  title: string;
  last_update_time: string;
};

export type ConversationPayload = BasePayload & {
  rebuild: Message[];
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
