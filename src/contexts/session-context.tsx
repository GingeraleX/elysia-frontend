"use client";

import {
  createContext,
  useEffect,
  useRef,
  useState,
  useContext,
  useCallback,
  useMemo,
} from "react";
import { usePathname } from "next/navigation";
import { isAppPathname } from "@/lib/i18n/paths";
import { initializeUser } from "@/lib/api/initialize-user";
import { saveConfig } from "@/lib/api/save-config";
import { UserConfig } from "@/domain/objects";
import { getConfigList } from "@/lib/api/get-config-list";
import { getConfig } from "@/lib/api/get-config";
import { BasePayload, ConfigListEntry, ConfigPayload, CorrectSettings } from "@/domain/payloads";
import { createConfig } from "@/lib/api/create-config";
import { loadConfig } from "@/lib/api/load-config";
import { deleteConfig } from "@/lib/api/delete-config";
import { ToastContext } from "./toast-context";
import { useLocalization } from "./localization-context";
import { useDeviceId } from "@/hooks/get-device-id";
import {
  GUEST_USER_CONFIG,
  GUEST_CONFIG_LIST_ENTRY,
  GUEST_CORRECT_SETTINGS,
} from "@/domain/config/guest-config";

export const SessionContext = createContext<{
  mode: string;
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
}>({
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

export const SessionProvider = ({ children }: { children: React.ReactNode }) => {
  const { showErrorToast, showSuccessToast, showWarningToast } = useContext(ToastContext);
  const { t } = useLocalization();

  const [mode, setMode] = useState<string>("home");

  const pathname = usePathname();

  const [showRateLimitDialog, setShowRateLimitDialog] = useState<boolean>(false);

  // Use device fingerprint for guests OR user_id from localStorage for authenticated users
  const deviceId = useDeviceId();
  const getActualUserId = () => {
    if (typeof window === "undefined") return null;

    // Check if user is authenticated (has JWT token)
    const authToken = localStorage.getItem("auth_token");
    if (authToken) {
      // First, try to get user_id directly from localStorage (set by AuthContext)
      const storedUserId = localStorage.getItem("user_id");
      if (storedUserId) {
        return storedUserId;
      }

      // Fallback: Extract user_id from JWT token payload
      try {
        const encodedPayload = authToken.split(".")[1];
        if (!encodedPayload) return deviceId;
        const payload = JSON.parse(atob(encodedPayload));
        if (payload.userId) {
          return payload.userId;
        }
        if (payload.sub) {
          return payload.sub;
        }
      } catch {
        // Silent fail on JWT parse
      }
    }

    // Fall back to device fingerprint for guests
    return deviceId;
  };

  // Guest mode flag — when true, all backend config calls are bypassed
  const isGuestMode = useRef(false);

  const [userId, setUserId] = useState<string | null>(null);
  const previousUserIdRef = useRef<string | null>(null);

  // Update userId when auth token or user_id changes in localStorage
  useEffect(() => {
    const checkAuthState = () => {
      if (!deviceId) return;

      const token = localStorage.getItem("auth_token");
      const guestMode = localStorage.getItem("guest_mode");
      const isAuth = !!token;

      // If user has token, they're authenticated - clear guest mode flag
      if (isAuth && guestMode === "true") {
        localStorage.removeItem("guest_mode");
      }

      // ── Guest mode: inject static config instantly, skip all backend calls ──
      const nowGuest = !isAuth && guestMode === "true";
      if (nowGuest && !isGuestMode.current) {
        isGuestMode.current = true;
        console.log("[SessionContext] Guest mode detected — using static config");
        setUserConfig(GUEST_USER_CONFIG);
        setConfigIDs([GUEST_CONFIG_LIST_ENTRY]);
        setCorrectSettings(GUEST_CORRECT_SETTINGS);
        setLoadingConfig(false);
        setLoadingConfigs(false);
        initialized.current = true;
        previousUserIdRef.current = deviceId;
        setUserId(deviceId);
        return;
      }
      // Leaving guest mode (e.g. user just logged in) — reset static state
      if (!nowGuest && isGuestMode.current) {
        isGuestMode.current = false;
        initialized.current = false;
        setUserConfig(null);
        setConfigIDs([]);
        setCorrectSettings(null);
      }

      const actualId = getActualUserId();
      console.log(
        `[SessionContext] checkAuthState: isAuth=${isAuth}, actualId=${actualId}, previousId=${previousUserIdRef.current}`,
      );

      // Only update if userId actually changed (avoid cascading re-renders)
      if (actualId !== previousUserIdRef.current) {
        console.log(
          `[SessionContext] userId changed from ${previousUserIdRef.current} to ${actualId}`,
        );
        previousUserIdRef.current = actualId;
        setUserId(actualId);
      }
    };

    // Initial check on component mount
    checkAuthState();

    // Listen for storage changes (login/logout in other tabs or same-tab auth changes)
    // Using 'change' event which fires for ALL storage changes including same-tab
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "auth_token" || e.key === "user_id" || e.key === "guest_mode") {
        checkAuthState();
      }
    };

    window.addEventListener("storage", handleStorageChange);

    // Also manually check auth state periodically in case storage event misses same-tab changes
    // This is a fallback for when auth context updates localStorage directly
    const interval = setInterval(checkAuthState, 2000);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      clearInterval(interval);
    };
    // Auth listeners bind once per device; getActualUserId/checkAuthState are stable closures
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId]);
  const [userConfig, setUserConfig] = useState<UserConfig | null>(null);
  const [configIDs, setConfigIDs] = useState<ConfigListEntry[]>([]);
  const [correctSettings, setCorrectSettings] = useState<CorrectSettings | null>(null);
  const [loadingConfig, setLoadingConfig] = useState<boolean>(false);
  const [loadingConfigs, setLoadingConfigs] = useState<boolean>(false);
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const initialized = useRef(false);
  const [fetchCollectionFlag, setFetchCollectionFlag] = useState<boolean>(false);
  const [fetchConversationFlag, setFetchConversationFlag] = useState<boolean>(false);

  // Add tracking refs to prevent duplicate API calls
  const lastConfigFetchRef = useRef<{ userId: string; timestamp: number } | null>(null);
  const lastCurrentConfigFetchRef = useRef<{ userId: string; timestamp: number } | null>(null);
  const CONFIG_FETCH_DEBOUNCE = 1000; // 1 second debounce

  const [unsavedChanges, setUnsavedChanges] = useState<boolean>(false);

  const triggerFetchCollection = useCallback(() => {
    setFetchCollectionFlag((prev) => !prev);
  }, []);

  const triggerFetchConversation = useCallback(() => {
    setFetchConversationFlag((prev) => !prev);
  }, []);

  const getConfigIDs = useCallback(
    async (user_id: string) => {
      // Guest mode — static list already set
      if (isGuestMode.current) return;

      // Prevent duplicate fetches - if we fetched this user within 1 second, skip
      const now = Date.now();
      if (
        lastConfigFetchRef.current?.userId === user_id &&
        now - lastConfigFetchRef.current.timestamp < CONFIG_FETCH_DEBOUNCE
      ) {
        return;
      }

      setLoadingConfigs(true);
      setConfigIDs([]);
      if (!user_id) {
        return;
      }
      const configList = await getConfigList(user_id);

      if (configList.error) {
        showErrorToast("Failed to Load Configuration List", configList.error);
      }

      // Deduplicate configs by config_id (in case backend returns duplicates)
      const uniqueConfigs = Array.from(
        new Map(configList.configs.map((cfg) => [cfg.config_id, cfg])).values(),
      );

      // Sort configs by last_used date in descending order (most recent first)
      const sortedConfigs = uniqueConfigs.sort((a, b) => {
        return new Date(b.last_update_time).getTime() - new Date(a.last_update_time).getTime();
      });
      setConfigIDs(sortedConfigs);
      setLoadingConfigs(false);

      // Update last fetch time
      lastConfigFetchRef.current = { userId: user_id, timestamp: now };
    },
    [showErrorToast],
  );

  // TODO : Add fetching all possible model names from the API

  const fetchCurrentConfig = useCallback(async () => {
    // Guest mode — static config already set
    if (isGuestMode.current) return;

    // Prevent duplicate fetches - if we fetched this user within 1 second, skip
    const now = Date.now();
    if (
      lastCurrentConfigFetchRef.current?.userId === userId &&
      now - lastCurrentConfigFetchRef.current.timestamp < CONFIG_FETCH_DEBOUNCE
    ) {
      return;
    }

    setLoadingConfig(true);
    if (!userId) {
      return;
    }
    const config = await getConfig(userId);
    if (config.error) {
      console.error(config.error);
      showErrorToast("Failed to Load Configuration", config.error);
      return;
    }
    setUserConfig({
      backend: config.config,
      frontend: config.frontend_config,
    });
    setLoadingConfig(false);

    // Update last fetch time
    lastCurrentConfigFetchRef.current = { userId, timestamp: now };
  }, [userId, showErrorToast]);

  const updateUnsavedChanges = (unsaved: boolean) => {
    setUnsavedChanges(unsaved);
  };

  // Reset initialization when user ID changes (e.g., guest → registered user)
  useEffect(() => {
    // Don't reset for guest mode — static config is already in place
    if (userId && !isGuestMode.current) {
      initialized.current = false; // Reset so we re-initialize
    }
  }, [userId]);

  useEffect(() => {
    if (initialized.current || !userId) return;
    initUser();
    // initUser is a stable local closure guarded by the initialized ref; run only when userId changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // The sidebar "mode" is which group of nav items is highlighted. It was
  // derived from the pathname back when each view had its own path; every view
  // is a ?page= value on one document now, so that chain could only ever hit
  // the first branch and set "home" inside the product. Reading the param puts
  // it back in sync with what is actually on screen.
  useEffect(() => {
    // Only the workspace document has a mode. "/" is the marketing page.
    if (!isAppPathname(pathname)) return;

    const page =
      typeof window === "undefined"
        ? null
        : new URLSearchParams(window.location.search).get("page");

    switch (page) {
      case "data":
      case "collection":
      case "import":
      case "files":
        setMode("data-explorer");
        break;
      case "eval":
      case "display":
      case "feedback":
        setMode("evaluation");
        break;
      case "settings":
      case "theme":
      case "elysia":
      case "admin":
        setMode("settings");
        break;
      default:
        setMode("home");
    }
  }, [pathname]);

  const initUser = async () => {
    if (!userId) {
      return;
    }

    // Guest mode — static config already injected by checkAuthState
    if (isGuestMode.current) {
      return;
    }

    // Prevent duplicate initialization
    if (initialized.current) {
      console.log("User already initialized, skipping init");
      return;
    }

    const user_object = await initializeUser(userId);
    setLoadingConfig(true);

    if (user_object.error) {
      console.error("User initialization error:", user_object.error);
      // Don't show error toast on transient errors during page load
      if (!user_object.error.includes("not found")) {
        showErrorToast("Failed to Initialize User", user_object.error);
      }
      return;
    }

    if (process.env.NODE_ENV === "development") {
      console.log("Initialized user with id: " + userId);
    }

    getConfigIDs(userId);
    setUserConfig({
      backend: user_object.config,
      frontend: user_object.frontend_config,
    });
    setCorrectSettings(user_object.correct_settings);
    setLoadingConfig(false);
    initialized.current = true;
  };

  const enableRateLimitDialog = () => {
    setShowRateLimitDialog(true);
  };

  const updateConfig = useCallback(
    async (config: UserConfig, setDefault: boolean = false) => {
      // Guest mode — config changes are not persisted
      if (isGuestMode.current) {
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
      });
      // Optimistically update configIDs so only the new default shows the indicator
      // dot — prevents a brief flash where both the old and new show as default.
      if (setDefault && response.config?.id) {
        const newDefaultId = response.config.id;
        setConfigIDs((prev) =>
          prev.map((c) => ({
            ...c,
            default: c.config_id === newDefaultId,
          })),
        );
      }
      getConfigIDs(userId || "");
      setLoadingConfig(false);
      triggerFetchCollection();
      triggerFetchConversation();
      setSavingConfig(false);
      return true;
    },
    [
      userId,
      showErrorToast,
      showSuccessToast,
      showWarningToast,
      t,
      getConfigIDs,
      triggerFetchCollection,
      triggerFetchConversation,
    ],
  );

  const handleLoadConfig = useCallback(
    async (user_id: string, config_id: string) => {
      // Guest mode — only one static config, nothing to load
      if (isGuestMode.current) return;

      if (!user_id || !config_id) {
        return;
      }
      setLoadingConfig(true);
      const response: ConfigPayload = await loadConfig(user_id, config_id);
      if (response.error) {
        console.error(response.error);
        showErrorToast("Failed to Load Configuration", response.error);
      } else {
        showSuccessToast("Configuration Loaded", "Configuration loaded successfully.");
      }
      setUserConfig({
        backend: response.config,
        frontend: response.frontend_config,
      });
      setLoadingConfig(false);
    },
    [showErrorToast, showSuccessToast],
  );

  const handleCreateConfig = useCallback(
    async (user_id: string) => {
      // Guest mode — cannot create additional configs
      if (isGuestMode.current) {
        showWarningToast(t("guest.title"), t("guest.signInCreateConfigurations"));
        return;
      }

      if (!user_id || loadingConfig) {
        // Prevent duplicate calls while already creating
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

        // Check if name already exists and generate unique name if needed
        if (response.config) {
          const baseName = response.config.name || "New Config";
          let uniqueName = baseName;
          let counter = 1;

          while (configIDs.some((config) => config.name === uniqueName)) {
            uniqueName = `${baseName} ${counter}`;
            counter++;
          }

          // Update the config with unique name if needed
          if (uniqueName !== baseName) {
            response.config.name = uniqueName;
          }
        }

        setUserConfig({
          backend: response.config,
          frontend: response.frontend_config,
        });

        showSuccessToast("Configuration Created", "New configuration created successfully.");

        // Refresh config list
        await getConfigIDs(user_id);
      } catch (error) {
        console.error("[SessionContext] Unexpected error creating config:", error);
        showErrorToast("Failed to Create Configuration", String(error));
      } finally {
        setLoadingConfig(false);
      }
    },
    [configIDs, loadingConfig, showErrorToast, showSuccessToast, showWarningToast, getConfigIDs, t],
  );

  const handleDeleteConfig = useCallback(
    async (user_id: string, config_id: string, selectedConfig: boolean) => {
      // Guest mode — cannot delete config
      if (isGuestMode.current) return;

      if (!user_id || !config_id) {
        return;
      }
      setLoadingConfig(true);
      const response: BasePayload = await deleteConfig(user_id, config_id);
      if (response.error) {
        console.error(response.error);
        showErrorToast("Failed to Delete Configuration", response.error);
      } else {
        showSuccessToast("Configuration Deleted", "Configuration deleted successfully.");
        if (selectedConfig) {
          // Find another config to load
          const otherConfig = configIDs.find((config) => config.config_id !== config_id);
          if (otherConfig) {
            handleLoadConfig(user_id, otherConfig.config_id);
          } else {
            setUserConfig(null);
          }
        }
      }
      getConfigIDs(user_id);
      setLoadingConfig(false);
      triggerFetchConversation();
      triggerFetchCollection();
    },
    [
      configIDs,
      showErrorToast,
      showSuccessToast,
      getConfigIDs,
      handleLoadConfig,
      triggerFetchConversation,
      triggerFetchCollection,
    ],
  );

  return (
    <SessionContext.Provider
      value={useMemo(
        () => ({
          mode,
          id: userId || "",
          showRateLimitDialog,
          enableRateLimitDialog,
          userConfig,
          savingConfig,
          fetchCurrentConfig,
          configIDs,
          updateConfig,
          handleCreateConfig,
          getConfigIDs,
          handleLoadConfig,
          handleDeleteConfig,
          loadingConfig,
          loadingConfigs,
          correctSettings,
          fetchCollectionFlag,
          initialized: initialized.current,
          triggerFetchCollection,
          triggerFetchConversation,
          fetchConversationFlag,
          updateUnsavedChanges,
          unsavedChanges,
        }),
        [
          mode,
          userId,
          showRateLimitDialog,
          userConfig,
          savingConfig,
          fetchCurrentConfig,
          configIDs,
          updateConfig,
          handleCreateConfig,
          getConfigIDs,
          handleLoadConfig,
          handleDeleteConfig,
          loadingConfig,
          loadingConfigs,
          correctSettings,
          fetchCollectionFlag,
          triggerFetchCollection,
          triggerFetchConversation,
          fetchConversationFlag,
          unsavedChanges,
        ],
      )}
    >
      {children}
    </SessionContext.Provider>
  );
};
