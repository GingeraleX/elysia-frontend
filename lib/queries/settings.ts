"use client";

import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/eden";
import { asApiError, isRecord } from "./eden";
import type {
  AdminSettings,
  OwnerSettings,
  UserSettings,
} from "@/app/types/settings";

export const settingsKeys = {
  user: (userId: string) => ["settings", "user", userId] as const,
  admin: (tenantId: string) => ["settings", "admin", tenantId] as const,
  owner: ["settings", "owner"] as const,
};

export function userSettingsQuery(userId: string) {
  return queryOptions({
    queryKey: settingsKeys.user(userId),
    queryFn: async () => {
      const { data, error } = await api.settings.user({ userId }).get();
      if (error) throw asApiError(error);
      return (isRecord(data) ? data : {}) as unknown as UserSettings;
    },
    staleTime: 60_000,
  });
}

export function adminSettingsQuery(tenantId: string) {
  return queryOptions({
    queryKey: settingsKeys.admin(tenantId),
    queryFn: async () => {
      const { data, error } = await api.settings.admin({ tenantId }).get();
      if (error) throw asApiError(error);
      return (isRecord(data) ? data : {}) as unknown as AdminSettings;
    },
    staleTime: 60_000,
  });
}

/** Three tiers, three writes: personal, tenant, deployment. */
export function useUpdateUserSettings(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (updates: Partial<UserSettings>) => {
      const { data, error } = await api.settings.user({ userId }).patch(updates);
      if (error) throw asApiError(error);
      return (isRecord(data) ? data : {}) as unknown as UserSettings;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(settingsKeys.user(userId), updated);
    },
  });
}

export function useUpdateAdminSettings(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (updates: Partial<AdminSettings>) => {
      const { data, error } = await api.settings.admin({ tenantId }).patch(updates);
      if (error) throw asApiError(error);
      return (isRecord(data) ? data : {}) as unknown as AdminSettings;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(settingsKeys.admin(tenantId), updated);
    },
  });
}

export function useUpdateOwnerSettings() {
  return useMutation({
    mutationFn: async (updates: Partial<OwnerSettings>) => {
      const { data, error } = await api.settings.owner.patch(updates);
      if (error) throw asApiError(error);
      return (isRecord(data) ? data : {}) as unknown as OwnerSettings;
    },
  });
}
