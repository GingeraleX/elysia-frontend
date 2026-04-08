/**
 * useSettings Hook - Manage multi-tiered settings
 * Handles loading, updating, and validation of user/admin/owner settings
 */

import { useState, useCallback, useEffect } from "react";
import { UserSettings, AdminSettings, OwnerSettings, SettingsState } from "@/app/types/settings";

import { useQueryClient } from "@tanstack/react-query";
import {
  adminSettingsQuery,
  ownerSettingsQuery,
  useUpdateAdminSettings,
  useUpdateOwnerSettings,
  useUpdateUserSettings,
  userSettingsQuery,
} from "@/lib/queries/settings";

/**
 * The three settings tiers.
 *
 * `canOwner` is the role gate, not a preference: the deployment tier is an
 * owner-only endpoint, so a non-owner must not even ask for it. It defaults to
 * false so a caller that forgets cannot accidentally request it.
 */
export const useSettings = (userId: string | null, tenantId: string | null, canOwner = false) => {
  const [state, setState] = useState<SettingsState>({
    userSettings: null,
    adminSettings: null,
    ownerSettings: null,
    loading: true,
    saving: false,
    error: null,
  });
  const queryClient = useQueryClient();
  // The writes are mutations; their caches are updated on success, so a
  // settings screen that re-reads gets the value it just saved.
  const updateUser = useUpdateUserSettings(userId ?? "");
  const updateAdmin = useUpdateAdminSettings(tenantId ?? "");
  const updateOwner = useUpdateOwnerSettings();

  const loadSettings = useCallback(async () => {
    if (!userId || !tenantId) {
      /* Nothing to read and nothing on its way. Leaving `loading` true here is
         what made a session without a tenant spin forever instead of showing
         the page's own empty state. */
      setState((prev) => ({ ...prev, loading: false }));
      return;
    }

    setState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const [userSettings, adminSettings, ownerSettings] = await Promise.all([
        queryClient.fetchQuery(userSettingsQuery(userId)),
        queryClient.fetchQuery(adminSettingsQuery(tenantId)),
        canOwner ? queryClient.fetchQuery(ownerSettingsQuery()) : Promise.resolve(null),
      ]);
      setState((prev) => ({
        ...prev,
        userSettings,
        adminSettings,
        ownerSettings,
        loading: false,
      }));
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : "Unknown error",
        loading: false,
      }));
    }
  }, [userId, tenantId, canOwner, queryClient]);

  const updateUserSettings = useCallback(
    async (updates: Partial<UserSettings>) => {
      if (!userId) return false;
      setState((prev) => ({ ...prev, saving: true, error: null }));
      try {
        const updated = await updateUser.mutateAsync(updates);
        setState((prev) => ({
          ...prev,
          userSettings: { ...prev.userSettings, ...updated },
          saving: false,
        }));
        return true;
      } catch (error) {
        setState((prev) => ({
          ...prev,
          error: error instanceof Error ? error.message : "Unknown error",
          saving: false,
        }));
        return false;
      }
    },
    [userId, updateUser],
  );

  const updateAdminSettings = useCallback(
    async (updates: Partial<AdminSettings>) => {
      if (!tenantId) return false;
      setState((prev) => ({ ...prev, saving: true, error: null }));
      try {
        const updated = await updateAdmin.mutateAsync(updates);
        setState((prev) => ({
          ...prev,
          adminSettings: { ...prev.adminSettings, ...updated },
          saving: false,
        }));
        return true;
      } catch (error) {
        setState((prev) => ({
          ...prev,
          error: error instanceof Error ? error.message : "Unknown error",
          saving: false,
        }));
        return false;
      }
    },
    [tenantId, updateAdmin],
  );

  const updateOwnerSettings = useCallback(
    async (updates: Partial<OwnerSettings>) => {
      setState((prev) => ({ ...prev, saving: true, error: null }));
      try {
        const updated = await updateOwner.mutateAsync(updates);
        setState((prev) => ({
          ...prev,
          ownerSettings: { ...prev.ownerSettings, ...updated },
          saving: false,
        }));
        return true;
      } catch (error) {
        setState((prev) => ({
          ...prev,
          error: error instanceof Error ? error.message : "Unknown error",
          saving: false,
        }));
        return false;
      }
    },
    [updateOwner],
  );

  // Load settings on mount
  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  return {
    ...state,
    loadSettings,
    updateUserSettings,
    updateAdminSettings,
    updateOwnerSettings,
  };
};
