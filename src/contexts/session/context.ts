/**
 * The `SessionContext` value shape, and the default the tree sees
 * before a provider mounts.
 *
 * Every field the context carries is declared here so the provider
 * cannot hand out an object that is missing one, and so a consumer
 * that reads `ctx.somethingNew` fails typecheck the moment the
 * provider stops writing it. Extracted from the 661-line god
 * component so the type is the single place a new field has to be
 * added before the hook that owns it.
 */
import { createContext } from "react";
import type { UserConfig } from "@/domain/objects";
import type { ConfigListEntry, CorrectSettings } from "@/domain/payloads";
import type { SidebarMode } from "./derive-mode";

export interface SessionContextValue {
  mode: SidebarMode;
  id: string | null;
  showRateLimitDialog: boolean;
  enableRateLimitDialog: () => void;
  userConfig: UserConfig | null;
  savingConfig: boolean;
  fetchCurrentConfig: () => void;
  configIDs: ConfigListEntry[];
  updateConfig: (config: UserConfig, setDefault: boolean) => Promise<boolean>;
  handleCreateConfig: (user_id: string) => void;
  getConfigIDs: (user_id: string) => void;
  handleLoadConfig: (user_id: string, config_id: string) => void;
  handleDeleteConfig: (user_id: string, config_id: string, selectedConfig: boolean) => void;
  loadingConfig: boolean;
  loadingConfigs: boolean;
  correctSettings: CorrectSettings | null;
  triggerFetchCollection: () => void;
  fetchCollectionFlag: boolean;
  initialized: boolean;
  triggerFetchConversation: () => void;
  fetchConversationFlag: boolean;
  updateUnsavedChanges: (unsaved: boolean) => void;
  unsavedChanges: boolean;
}

/**
 * Defaults a component can render against before `SessionProvider`
 * mounts — the SSR shape. The `mode: "home"` and the empty-string id
 * mirror what a first paint used to see; `id: null` on the type stays
 * because the hook genuinely has no user before `resolveUserId` lands.
 */
export const SessionContext = createContext<SessionContextValue>({
  mode: "home",
  id: "",
  showRateLimitDialog: false,
  enableRateLimitDialog: () => {},
  userConfig: null,
  savingConfig: false,
  fetchCurrentConfig: () => {},
  configIDs: [],
  updateConfig: async () => false,
  handleCreateConfig: () => {},
  getConfigIDs: () => {},
  handleLoadConfig: () => {},
  handleDeleteConfig: () => {},
  loadingConfig: false,
  loadingConfigs: false,
  correctSettings: null,
  triggerFetchCollection: () => {},
  fetchCollectionFlag: false,
  initialized: false,
  triggerFetchConversation: () => {},
  fetchConversationFlag: false,
  updateUnsavedChanges: () => {},
  unsavedChanges: false,
});
