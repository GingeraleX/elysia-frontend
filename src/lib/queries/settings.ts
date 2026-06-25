"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/eden";
import { authHeaders } from "@/lib/auth-headers";
import { asApiError, isRecord } from "./eden";
import { bool, nullableStr, oneOf, rec, str } from "./narrow";
import {
  DIGEST_VALUES,
  LOG_LEVEL_VALUES,
  type DeploymentSettings,
  type DeploymentSettingsUpdate,
  type UserSettings,
  type UserSettingsUpdate,
} from "@/domain/settings";

/**
 * Settings reads, decoded rather than asserted.
 *
 * The routes answer `{ success, settings: {...} }`, and these queries used to be
 * `(isRecord(data) ? data : {}) as unknown as UserSettings` — which handed the
 * settings screen the ENVELOPE cast to the settings type, so every field it read
 * was `undefined`. The decoders below take `data.settings`, copy the fields the
 * routes actually send, and fall back per field, so a missing one is a default
 * rather than a lie.
 *
 * Two tiers. The personal profile (`/settings/user/:userId`) is the account's
 * name, avatar and notification preferences; the deployment tier
 * (`/settings/owner`) is the logging policy the whole backend filters through,
 * writable by an owner and persisted. Real users and models keep their own API
 * clients.
 */

function settingsOf(data: unknown): Record<string, unknown> {
  const envelope = rec(data);
  return isRecord(envelope.settings) ? envelope.settings : {};
}

export function asUserSettings(data: unknown): UserSettings {
  const s = settingsOf(data);
  return {
    userId: str(s.userId),
    name: nullableStr(s.name),
    email: str(s.email),
    avatarUrl: nullableStr(s.avatarUrl),
    emailNotifications: bool(s.emailNotifications, true),
    pushNotifications: bool(s.pushNotifications, true),
    digestFrequency: oneOf(s.digestFrequency, DIGEST_VALUES, "weekly"),
  };
}

export function asDeploymentSettings(data: unknown): DeploymentSettings {
  const s = settingsOf(data);
  return {
    loggingLevel: oneOf(s.loggingLevel, LOG_LEVEL_VALUES, "info"),
    enableDetailedLogging: bool(s.enableDetailedLogging, false),
    systemVersion: str(s.systemVersion),
    environment: str(s.environment),
  };
}

export const settingsKeys = {
  user: (userId: string) => ["settings", "user", userId] as const,
  deployment: (ownerId: string, targetUserId?: string) =>
    targetUserId
      ? (["settings", "owner", "deployment", ownerId, targetUserId] as const)
      : (["settings", "owner", "deployment", ownerId] as const),
};

/**
 * The request options for a deployment-tier call. With no target the call edits
 * the caller's own tenant logging policy, as it always was; naming an account
 * adds `?user_id=`, which the backend resolver turns into that account's tenant
 * for an OWNER only — the per-tenant inspector.
 */
function deploymentRequestOptions(targetUserId?: string) {
  return targetUserId
    ? { headers: authHeaders(), query: { user_id: targetUserId } }
    : { headers: authHeaders() };
}

export function userSettingsQuery(userId: string) {
  return queryOptions({
    queryKey: settingsKeys.user(userId),
    queryFn: async () => {
      const { data, error } = await api.settings.user({ userId }).get({ headers: authHeaders() });
      if (error) throw asApiError(error);
      return asUserSettings(data);
    },
    staleTime: 60_000,
  });
}

/**
 * The shared profile source: the Profile section and the avatar circle read one
 * cache, so a saved name or avatar updates both. Disabled without a user id —
 * a guest has no account row to read.
 */
export function useProfileQuery(userId: string | undefined) {
  return useQuery({ ...userSettingsQuery(userId ?? ""), enabled: Boolean(userId) });
}

/**
 * The deployment's logging policy, as the backend is running it.
 *
 * No retry: a 403 is an answer, not a transient failure, and asking three more
 * times only asks the backend to refuse the same caller again. No stale time
 * either — the panel is the one place that must not show a level the process has
 * already moved past.
 */
export function deploymentSettingsQuery(ownerId: string, targetUserId?: string) {
  return queryOptions({
    queryKey: settingsKeys.deployment(ownerId, targetUserId),
    queryFn: async () => {
      const { data, error } = await api.settings.owner.get(deploymentRequestOptions(targetUserId));
      if (error) throw asApiError(error);
      return asDeploymentSettings(data);
    },
    retry: false,
    refetchOnWindowFocus: false,
  });
}

/** The personal profile write. */
export function useUpdateUserSettings(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (updates: UserSettingsUpdate) => {
      const { data, error } = await api.settings
        .user({ userId })
        .patch(updates, { headers: authHeaders() });
      if (error) throw asApiError(error);
      return asUserSettings(data);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(settingsKeys.user(userId), updated);
    },
  });
}

/**
 * The deployment write. The response is the authority: the backend persists
 * first and applies second, so what it answers is what the process now runs at.
 */
export function useUpdateDeploymentSettings(ownerId: string, targetUserId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (updates: DeploymentSettingsUpdate) => {
      const { data, error } = await api.settings.owner.patch(
        updates,
        deploymentRequestOptions(targetUserId),
      );
      if (error) throw asApiError(error);
      return asDeploymentSettings(data);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(settingsKeys.deployment(ownerId, targetUserId), updated);
    },
  });
}
