"use client";

/**
 * ModeContext — single source of truth for cloud/local processing mode.
 *
 * All components that display or switch mode (ModeToggle, ModelsSection,
 * ProcessingModeSection, ImportDataPage) subscribe here instead of each
 * independently calling getModeStatus() on mount.
 *
 * When switchMode() is called from any component the shared `mode` state
 * updates immediately, causing every subscriber to re-render in sync.
 *
 * The tenant's own right to be offered the switch travels with the mode: the
 * backend reads both from the tenant's configuration and reports them together,
 * so a tenant that hides the switch has it hidden for every reader of that
 * tenancy and not only for the one who set it.
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  getModeStatus,
  toggleMode as apiToggleMode,
  SystemMode,
  type ModeStatusResponse,
} from "@/lib/api/mode-toggle";
import { useAuth } from "./auth-context";

interface ModeContextValue {
  /** Current backend processing mode. */
  mode: SystemMode;
  /** True while a switch request is in-flight. */
  switching: boolean;
  /** True while the initial getModeStatus() fetch is pending. */
  loading: boolean;
  /**
   * Whether the tenant's sidebar may show the local/cloud switch.
   *
   * The tenant decides it, and the backend reports it beside the mode. True
   * until the tenant's own answer arrives, so the switch is never missing from
   * a sidebar that is entitled to it.
   */
  showModeSwitch: boolean;
  /**
   * Switch to the requested mode.
   * Calls the backend, updates shared state on success, and returns true.
   * Returns false on failure — callers should show their own error UI.
   */
  switchMode: (to: SystemMode) => Promise<boolean>;
  /**
   * Read the tenant's mode and switch flag again.
   *
   * Called after the tenant saves a configuration: the switch it governs lives
   * in that configuration, so the sidebar has to hear about it without waiting
   * for a reload.
   */
  refresh: () => Promise<void>;
}

export const ModeContext = createContext<ModeContextValue>({
  mode: "cloud",
  switching: false,
  loading: true,
  showModeSwitch: true,
  switchMode: async () => false,
  refresh: async () => {},
});

export function ModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<SystemMode>("cloud");
  const [switching, setSwitching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showModeSwitch, setShowModeSwitch] = useState(true);

  /** The status the backend reported, read into the shared state. */
  const applyStatus = useCallback((res: ModeStatusResponse) => {
    setMode(res.mode);
    setShowModeSwitch(res.show_mode_switch !== false);
  }, []);

  // The mode is the signed-in tenant's, not the machine's: the backend scopes
  // mode-status by the bearer token Eden attaches, so it has to be read again
  // whenever the identity changes — login, logout, or a session restored in
  // another tab. Keyed on the account id; a guest reads cloud and never switches.
  const { user } = useAuth();
  const identity = user?.id ?? null;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getModeStatus()
      .then((res) => {
        if (!cancelled) applyStatus(res);
      })
      .catch(() => {
        /* leave default "cloud" on network error */
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [identity, applyStatus]);

  const refresh = useCallback(async () => {
    try {
      applyStatus(await getModeStatus());
    } catch {
      /* keep what we know: a failed read is not a reason to change the mode */
    }
  }, [applyStatus]);

  const switchMode = useCallback(
    async (to: SystemMode): Promise<boolean> => {
      if (to === mode || switching) return false;
      setSwitching(true);
      try {
        const res = await apiToggleMode(to);
        if (res.success) {
          setMode(res.mode);
          return true;
        }
        return false;
      } catch {
        return false;
      } finally {
        setSwitching(false);
      }
    },
    [mode, switching],
  );

  return (
    <ModeContext.Provider value={{ mode, switching, loading, showModeSwitch, switchMode, refresh }}>
      {children}
    </ModeContext.Provider>
  );
}

/** Convenience hook — throws if used outside ModeProvider. */
export function useMode(): ModeContextValue {
  return useContext(ModeContext);
}
