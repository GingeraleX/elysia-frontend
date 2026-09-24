"use client";

/**
 * Every action the settings screen and the config list take.
 *
 * Owns the state that has to sit next to the actions (userConfig,
 * configIDs, correctSettings, the three loading/saving flags, the
 * two debounce refs) so the sidebar-mode and identity hooks have no
 * idea a config even exists. Each action still calls `showErrorToast`
 * / `showSuccessToast` / `showWarningToast` on the paths the previous
 * inline code did; the strings are unchanged because a locale key
 * rename belongs in its own checkpoint.
 *
 * The two debounce refs (`lastConfigFetchRef`, `lastCurrentConfigFetchRef`)
 * keep the workspace from re-listing configs on every render; both
 * read the wall clock, so a fast double-mount (React 18 Strict Mode)
 * still produces one network call. The window is `CONFIG_FETCH_DEBOUNCE_MS`
 * and pinned by `session-config-actions.test.ts`.
 *
 * Guest mode is a first-class branch on every action: reads return
 * the static config without a call, writes toast "temporary" and
 * refuse to hit the backend. `isGuestModeRef` is the source of
 * truth for that decision and comes from `useSessionIdentity`.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { initializeUser } from "@/lib/api/initialize-user";
import { saveConfig } from "@/lib/api/save-config";
import { getConfigList } from "@/lib/api/get-config-list";
import { getConfig } from "@/lib/api/get-config";
import { createConfig } from "@/lib/api/create-config";
import { loadConfig } from "@/lib/api/load-config";
import { deleteConfig } from "@/lib/api/delete-config";
import type { UserConfig } from "@/domain/objects";
import type {
  BasePayload,
  ConfigListEntry,
  ConfigPayload,
  CorrectSettings,
} from "@/domain/payloads";
import {
  GUEST_USER_CONFIG,
  GUEST_CONFIG_LIST_ENTRY,
  GUEST_CORRECT_SETTINGS,
} from "@/domain/config/guest-config";
import { ToastContext } from "../toast-context";
import { useLocalization } from "../localization-context";
import { setRequestDeadline } from "@/lib/session/request-deadline";
import { useContext } from "react";

const CONFIG_FETCH_DEBOUNCE_MS = 1000;

interface ToastActions {
  showErrorToast: (title: string, body: string) => void;
  showSuccessToast: (title: string, body: string) => void;
  showWarningToast: (title: string, body: string) => void;
}

export interface ConfigActions {
  userConfig: UserConfig | null;
  setUserConfig: (value: UserConfig | null) => void;
  configIDs: ConfigListEntry[];
  setConfigIDs: (
    value: ConfigListEntry[] | ((prev: ConfigListEntry[]) => ConfigListEntry[]),
  ) => void;
  correctSettings: CorrectSettings | null;
  setCorrectSettings: (value: CorrectSettings | null) => void;
  loadingConfig: boolean;
  setLoadingConfig: (value: boolean) => void;
  loadingConfigs: boolean;
  setLoadingConfigs: (value: boolean) => void;
  savingConfig: boolean;
  unsavedChanges: boolean;
  updateUnsavedChanges: (unsaved: boolean) => void;
  getConfigIDs: (user_id: string) => Promise<void> | void;
  fetchCurrentConfig: () => Promise<void> | void;
  updateConfig: (config: UserConfig, setDefault?: boolean) => Promise<boolean>;
  handleCreateConfig: (user_id: string) => Promise<void> | void;
  handleLoadConfig: (user_id: string, config_id: string) => Promise<void> | void;
  handleDeleteConfig: (
    user_id: string,
    config_id: string,
    selectedConfig: boolean,
  ) => Promise<void> | void;
  /** Injects the static guest config; called by `useSessionIdentity` on entering guest mode. */
  enterGuestMode: () => void;
  /** Clears everything guest mode injected; called on leaving guest mode. */
  exitGuestMode: () => void;
  /** Triggers `initUser` when the identity changes and the flag is still false. */
  runInitIfPending: (userId: string | null, initializedRef: React.RefObject<boolean>) => void;
}

export function useConfigActions(deps: {
  userId: string | null;
  isGuestModeRef: React.RefObject<boolean>;
  initializedRef: React.RefObject<boolean>;
  triggerFetchCollection: () => void;
  triggerFetchConversation: () => void;
  /**
   * Whether loading a config publishes its client_timeout as the session's
   * request budget. The budget is one module-global, so an isolated inspector
   * editing another tenant's config passes false: the inspected tenant's
   * timeout must not become the budget the caller's own requests run under.
   */
  applyRequestDeadline?: boolean;
}): ConfigActions {
  const { showErrorToast, showSuccessToast, showWarningToast }: ToastActions =
    useContext(ToastContext);
  const { t } = useLocalization();
  const {
    userId,
    isGuestModeRef,
    initializedRef,
    triggerFetchCollection,
    triggerFetchConversation,
    applyRequestDeadline = true,
  } = deps;

  const [userConfig, setUserConfig] = useState<UserConfig | null>(null);
  const [configIDs, setConfigIDs] = useState<ConfigListEntry[]>([]);
  const [correctSettings, setCorrectSettings] = useState<CorrectSettings | null>(null);
  const [loadingConfig, setLoadingConfig] = useState<boolean>(false);
  const [loadingConfigs, setLoadingConfigs] = useState<boolean>(false);
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const [unsavedChanges, setUnsavedChanges] = useState<boolean>(false);

  const lastConfigFetchRef = useRef<{ userId: string; timestamp: number } | null>(null);
  const lastCurrentConfigFetchRef = useRef<{ userId: string; timestamp: number } | null>(null);

  /* One effect rather than a call beside each of the six `setUserConfig` sites:
   * every path that loads, saves, creates or clears a config lands here, guest
   * mode and sign-out included. */
  useEffect(() => {
    if (applyRequestDeadline) setRequestDeadline(userConfig?.frontend?.client_timeout);
  }, [userConfig?.frontend?.client_timeout, applyRequestDeadline]);

  const updateUnsavedChanges = (unsaved: boolean) => {
    setUnsavedChanges(unsaved);
  };

  const getConfigIDs = useCallback(
    async (user_id: string) => {
      if (isGuestModeRef.current) return;

      const now = Date.now();
      if (
        lastConfigFetchRef.current?.userId === user_id &&
        now - lastConfigFetchRef.current.timestamp < CONFIG_FETCH_DEBOUNCE_MS
      ) {
        return;
      }

      setLoadingConfigs(true);
      setConfigIDs([]);
      if (!user_id) return;

      const configList = await getConfigList(user_id);
      if (configList.error) showErrorToast("Failed to Load Configuration List", configList.error);

      const uniqueConfigs = Array.from(
        new Map(configList.configs.map((cfg) => [cfg.config_id, cfg])).values(),
      );
      const sortedConfigs = uniqueConfigs.sort((a, b) => {
        return new Date(b.last_update_time).getTime() - new Date(a.last_update_time).getTime();
      });
      setConfigIDs(sortedConfigs);
      setLoadingConfigs(false);
      lastConfigFetchRef.current = { userId: user_id, timestamp: now };
    },
    [isGuestModeRef, showErrorToast],
  );

  const fetchCurrentConfig = useCallback(async () => {
    if (isGuestModeRef.current) return;

    const now = Date.now();
    if (
      lastCurrentConfigFetchRef.current?.userId === userId &&
      now - lastCurrentConfigFetchRef.current.timestamp < CONFIG_FETCH_DEBOUNCE_MS
    ) {
      return;
    }

    setLoadingConfig(true);
    if (!userId) return;

    const config = await getConfig(userId);
    if (config.error) {
      console.error(config.error);
      showErrorToast("Failed to Load Configuration", config.error);
      return;
    }
    setUserConfig({
      backend: config.config,
      frontend: config.frontend_config,
      local_endpoint: config.local_endpoint,
    });
    setLoadingConfig(false);
    lastCurrentConfigFetchRef.current = { userId, timestamp: now };
  }, [isGuestModeRef, userId, showErrorToast]);

  const initUser = useCallback(async () => {
    if (!userId) return;
    if (isGuestModeRef.current) return;
    if (initializedRef.current) {
      console.log("User already initialized, skipping init");
      return;
    }

    const user_object = await initializeUser(userId);
    setLoadingConfig(true);

    if (user_object.error) {
      console.error("User initialization error:", user_object.error);
      if (!user_object.error.includes("not found")) {
        showErrorToast("Failed to Initialize User", user_object.error);
      }
      return;
    }

    if (process.env.NODE_ENV === "development") {
      console.log("Initialized user with id: " + userId);
    }

    await getConfigIDs(userId);
    setUserConfig({
      backend: user_object.config,
      frontend: user_object.frontend_config,
    });
    setCorrectSettings(user_object.correct_settings);
    setLoadingConfig(false);
    initializedRef.current = true;
  }, [getConfigIDs, isGuestModeRef, initializedRef, showErrorToast, userId]);

  const runInitIfPending = useCallback(
    (id: string | null, ref: React.RefObject<boolean>) => {
      if (ref.current || !id) return;
      void initUser();
    },
    [initUser],
  );

  useEffect(() => {
    if (initializedRef.current || !userId) return;
    void initUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const updateConfig = useCallback(
    async (config: UserConfig, setDefault: boolean = false) => {
      if (isGuestModeRef.current) {
        showWarningToast(t("guest.title"), t("guest.configTemporary"));
        return false;
      }

      setLoadingConfig(true);
      setSavingConfig(true);
      const response: ConfigPayload = await saveConfig(
        userId,
        config.backend,
        config.frontend,
        setDefault,
      );
      if (response.error) {
        console.error(response.error);
        showErrorToast("Failed to Save Configuration", response.error);
        setLoadingConfig(false);
        setSavingConfig(false);
        return false;
      } else if (response.warnings && response.warnings.length > 0) {
        response.warnings.forEach((warning) => {
          showWarningToast("Configuration Saved with Warning", warning);
        });
      } else {
        showSuccessToast("Configuration Saved", "Your configuration has been saved successfully.");
      }
      setUserConfig({
        backend: response.config,
        frontend: response.frontend_config,
        local_endpoint: response.local_endpoint,
      });
      // Optimistically update configIDs so only the new default shows
      // the indicator dot — prevents a brief flash where both the old
      // and new show as default.
      if (setDefault && response.config?.id) {
        const newDefaultId = response.config.id;
        setConfigIDs((prev) => prev.map((c) => ({ ...c, default: c.config_id === newDefaultId })));
      }
      await getConfigIDs(userId || "");
      setLoadingConfig(false);
      triggerFetchCollection();
      triggerFetchConversation();
      setSavingConfig(false);
      return true;
    },
    [
      isGuestModeRef,
      t,
      showWarningToast,
      userId,
      showErrorToast,
      showSuccessToast,
      getConfigIDs,
      triggerFetchCollection,
      triggerFetchConversation,
    ],
  );

  const handleLoadConfig = useCallback(
    async (user_id: string, config_id: string) => {
      if (isGuestModeRef.current) return;
      if (!user_id || !config_id) return;

      setLoadingConfig(true);
      const response: ConfigPayload = await loadConfig(user_id, config_id);
      if (response.error) {
        console.error(response.error);
        showErrorToast(t("settings.configLoadFailed"), response.error);
      } else {
        showSuccessToast(t("settings.configLoaded"), t("settings.configLoadedDesc"));
      }
      setUserConfig({
        backend: response.config,
        frontend: response.frontend_config,
        local_endpoint: response.local_endpoint,
      });
      setLoadingConfig(false);
    },
    [isGuestModeRef, showErrorToast, showSuccessToast, t],
  );

  const handleCreateConfig = useCallback(
    async (user_id: string) => {
      if (isGuestModeRef.current) {
        showWarningToast(t("guest.title"), t("guest.signInCreateConfigurations"));
        return;
      }
      if (!user_id || loadingConfig) {
        console.log(
          "[SessionContext] Config creation already in progress, ignoring duplicate call",
        );
        return;
      }

      setLoadingConfig(true);
      try {
        const response: ConfigPayload = await createConfig(user_id);
        if (response.error) {
          console.error("[SessionContext] Config creation error:", response.error);
          showErrorToast("Failed to Create Configuration", response.error);
          return;
        }

        // Check if name already exists and generate a unique name.
        if (response.config) {
          const baseName = response.config.name || "New Config";
          let uniqueName = baseName;
          let counter = 1;
          while (configIDs.some((config) => config.name === uniqueName)) {
            uniqueName = `${baseName} ${counter}`;
            counter++;
          }
          if (uniqueName !== baseName) response.config.name = uniqueName;
        }

        setUserConfig({
          backend: response.config,
          frontend: response.frontend_config,
          local_endpoint: response.local_endpoint,
        });
        showSuccessToast("Configuration Created", "New configuration created successfully.");
        await getConfigIDs(user_id);
      } catch (error) {
        console.error("[SessionContext] Unexpected error creating config:", error);
        showErrorToast("Failed to Create Configuration", String(error));
      } finally {
        setLoadingConfig(false);
      }
    },
    [
      isGuestModeRef,
      t,
      showWarningToast,
      loadingConfig,
      configIDs,
      showErrorToast,
      showSuccessToast,
      getConfigIDs,
    ],
  );

  const handleDeleteConfig = useCallback(
    async (user_id: string, config_id: string, selectedConfig: boolean) => {
      if (isGuestModeRef.current) return;
      if (!user_id || !config_id) return;

      setLoadingConfig(true);
      const response: BasePayload = await deleteConfig(user_id, config_id);
      if (response.error) {
        console.error(response.error);
        showErrorToast("Failed to Delete Configuration", response.error);
      } else {
        showSuccessToast("Configuration Deleted", "Configuration deleted successfully.");
        if (selectedConfig) {
          const otherConfig = configIDs.find((config) => config.config_id !== config_id);
          if (otherConfig) {
            await handleLoadConfig(user_id, otherConfig.config_id);
          } else {
            setUserConfig(null);
          }
        }
      }
      await getConfigIDs(user_id);
      setLoadingConfig(false);
      triggerFetchConversation();
      triggerFetchCollection();
    },
    [
      isGuestModeRef,
      configIDs,
      showErrorToast,
      showSuccessToast,
      handleLoadConfig,
      getConfigIDs,
      triggerFetchConversation,
      triggerFetchCollection,
    ],
  );

  const enterGuestMode = () => {
    setUserConfig(GUEST_USER_CONFIG);
    setConfigIDs([GUEST_CONFIG_LIST_ENTRY]);
    setCorrectSettings(GUEST_CORRECT_SETTINGS);
    setLoadingConfig(false);
    setLoadingConfigs(false);
    initializedRef.current = true;
  };

  const exitGuestMode = () => {
    initializedRef.current = false;
    setUserConfig(null);
    setConfigIDs([]);
    setCorrectSettings(null);
  };

  return {
    userConfig,
    setUserConfig,
    configIDs,
    setConfigIDs,
    correctSettings,
    setCorrectSettings,
    loadingConfig,
    setLoadingConfig,
    loadingConfigs,
    setLoadingConfigs,
    savingConfig,
    unsavedChanges,
    updateUnsavedChanges,
    getConfigIDs,
    fetchCurrentConfig,
    updateConfig,
    handleCreateConfig,
    handleLoadConfig,
    handleDeleteConfig,
    enterGuestMode,
    exitGuestMode,
    runInitIfPending,
  };
}
