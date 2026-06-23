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
import type { QuotaPayload } from "@enviria/contracts";
import type { UserConfig } from "@/domain/objects";
import type { ConfigListEntry, CorrectSettings } from "@/domain/payloads";
import type { SidebarMode } from "./derive-mode";

export interface SessionContextValue {
  mode: SidebarMode;
  id: string | null;
  showRateLimitDialog: boolean;
  enableRateLimitDialog: () => void;
  /**
   * The quota a turn was refused by, when one was.
   *
   * It is the quota itself and not a flag: the dialog that answers the refusal
   * has to say which limit ran out, how big it is and when it comes back, and
   * a flag carries none of that.
   */
  upgradeQuota: QuotaPayload | null;
  /** Opens the dialog that offers the way past an exhausted quota. */
  enableUpgradeDialog: (quota: QuotaPayload) => void;
  /** Closes it again. */
  dismissUpgradeDialog: () => void;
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
 * The value a consumer sees before `SessionProvider` mounts — the SSR
 * shape — and the base an isolated inspector provider builds on. The
 * `mode: "home"` and the empty-string id mirror what a first paint used
 * to see; `id: null` on the type stays because the hook genuinely has no
 * user before `resolveUserId` lands.
 *
 * Exported so `TenantConfigProvider` can spread it and override only the
 * config fields it owns, rather than restating thirty defaults that would
 * drift from this one the moment a field is added.
 */
export const sessionContextDefaults: SessionContextValue = {
  mode: "home",
  id: "",
  showRateLimitDialog: false,
  enableRateLimitDialog: () => {},
  upgradeQuota: null,
  enableUpgradeDialog: () => {},
  dismissUpgradeDialog: () => {},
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
};

export const SessionContext = createContext<SessionContextValue>(sessionContextDefaults);
