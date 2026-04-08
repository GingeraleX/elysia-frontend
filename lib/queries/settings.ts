"use client";

import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/eden";
import { asApiError, isRecord } from "./eden";
import type { AdminSettings, OwnerSettings, UserSettings } from "@/app/types/settings";

/**
 * Settings reads, decoded rather than asserted.
 *
 * The routes answer `{ success, settings: {...} }`, and these queries used to be
 * `(isRecord(data) ? data : {}) as unknown as UserSettings` — which handed the
 * settings screen the ENVELOPE cast to the settings type, so every field it read
 * was `undefined`. The decoders below take `data.settings`, copy the fields the
 * routes actually send, and fall back per field, so a missing one is a default
 * rather than a lie.
 */

const LANGUAGE = ["en", "es", "fr", "de", "ja", "zh"] as const;
const THEME = ["light", "dark", "auto"] as const;
const DIGEST = ["none", "daily", "weekly", "monthly"] as const;
const PRIVACY = ["strict", "normal", "loose"] as const;
const FONT_SIZE = ["small", "normal", "large"] as const;
const ENVIRONMENT = ["development", "staging", "production"] as const;
const LOG_LEVEL = ["debug", "info", "warn", "error"] as const;
const UPDATE_CHANNEL = ["stable", "beta", "dev"] as const;

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function num(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

/** ISO strings and Date objects both land here; unusable input becomes the epoch. */
function date(value: unknown): Date {
  const parsed = typeof value === "string" || typeof value === "number" ? new Date(value) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : new Date(0);
}

function strArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

/** One of a fixed set, without the cast an `includes` check would need. */
function oneOf<const T extends readonly string[]>(
  value: unknown,
  allowed: T,
  fallback: T[number],
): T[number] {
  for (const candidate of allowed) if (candidate === value) return candidate;
  return fallback;
}

function record(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

/** The `settings` object out of the envelope, or an empty record. */
function settingsOf(data: unknown): Record<string, unknown> {
  const envelope = record(data);
  return isRecord(envelope.settings) ? envelope.settings : {};
}

export function asUserSettings(data: unknown): UserSettings {
  const s = settingsOf(data);
  return {
    id: str(s.id),
    userId: str(s.userId),
    tenantId: str(s.tenantId),
    firstName: str(s.firstName),
    lastName: str(s.lastName),
    avatar: typeof s.avatar === "string" ? s.avatar : undefined,
    bio: typeof s.bio === "string" ? s.bio : undefined,
    language: oneOf(s.language, LANGUAGE, "en"),
    theme: oneOf(s.theme, THEME, "dark"),
    timezone: str(s.timezone, "UTC"),
    emailNotifications: bool(s.emailNotifications, true),
    pushNotifications: bool(s.pushNotifications, true),
    digestFrequency: oneOf(s.digestFrequency, DIGEST, "weekly"),
    dataPrivacy: oneOf(s.dataPrivacy, PRIVACY, "normal"),
    shareAnalytics: bool(s.shareAnalytics, true),
    reducedMotion: bool(s.reducedMotion, false),
    highContrast: bool(s.highContrast, false),
    fontSize: oneOf(s.fontSize, FONT_SIZE, "normal"),
    createdAt: date(s.createdAt),
    updatedAt: date(s.updatedAt),
  };
}

export function asAdminSettings(data: unknown): AdminSettings {
  const s = settingsOf(data);
  const policy = record(s.passwordPolicy);
  return {
    id: str(s.id),
    tenantId: str(s.tenantId),
    tenantName: str(s.tenantName, "Default Tenant"),
    tenantLogo: typeof s.tenantLogo === "string" ? s.tenantLogo : undefined,
    maxKnowledgeBaseSize: num(s.maxKnowledgeBaseSize, 100),
    maxUsersPerTenant: num(s.maxUsersPerTenant, 100),
    maxCollectionsPerUser: num(s.maxCollectionsPerUser, 50),
    allowExternalDataSources: bool(s.allowExternalDataSources, true),
    allowCustomIntegrations: bool(s.allowCustomIntegrations, true),
    allowPublicCollections: bool(s.allowPublicCollections, false),
    requireTwoFactor: bool(s.requireTwoFactor, false),
    monthlyTokenLimit: num(s.monthlyTokenLimit, 1_000_000),
    storageQuota: num(s.storageQuota, 100),
    apiCallsLimit: num(s.apiCallsLimit, 1_000_000),
    maxConcurrentRequests: num(s.maxConcurrentRequests, 100),
    enabledFeatures: strArray(s.enabledFeatures),
    disabledFeatures: strArray(s.disabledFeatures),
    betaFeatures: bool(s.betaFeatures, false),
    ipWhitelist: Array.isArray(s.ipWhitelist) ? strArray(s.ipWhitelist) : undefined,
    sessionTimeout: num(s.sessionTimeout, 60),
    passwordPolicy: {
      minLength: num(policy.minLength, 8),
      requireUppercase: bool(policy.requireUppercase, true),
      requireNumbers: bool(policy.requireNumbers, true),
      requireSpecialChars: bool(policy.requireSpecialChars, true),
    },
    auditLogging: bool(s.auditLogging, true),
    retentionDays: num(s.retentionDays, 90),
    gdprCompliant: bool(s.gdprCompliant, true),
    createdAt: date(s.createdAt),
    updatedAt: date(s.updatedAt),
    updatedBy: str(s.updatedBy),
  };
}

export function asOwnerSettings(data: unknown): OwnerSettings {
  const s = settingsOf(data);
  return {
    id: str(s.id),
    systemName: str(s.systemName, "Enviria"),
    systemVersion: str(s.systemVersion),
    environment: oneOf(s.environment, ENVIRONMENT, "production"),
    apiEndpoint: str(s.apiEndpoint),
    wsEndpoint: str(s.wsEndpoint),
    weaviateCluster: str(s.weaviateCluster),
    databaseUrl: str(s.databaseUrl),
    maintenanceMode: bool(s.maintenanceMode, false),
    maintenanceMessage: typeof s.maintenanceMessage === "string" ? s.maintenanceMessage : undefined,
    enableNewFeatures: bool(s.enableNewFeatures, false),
    enableAnalytics: bool(s.enableAnalytics, true),
    globalRateLimit: num(s.globalRateLimit, 1000),
    userRateLimit: num(s.userRateLimit, 100),
    maxTenants: num(s.maxTenants, 100),
    maxUsersGlobal: num(s.maxUsersGlobal, 10_000),
    monitoringEnabled: bool(s.monitoringEnabled, true),
    loggingLevel: oneOf(s.loggingLevel, LOG_LEVEL, "info"),
    alertingEnabled: bool(s.alertingEnabled, false),
    alertEmail: typeof s.alertEmail === "string" ? s.alertEmail : undefined,
    autoUpdate: bool(s.autoUpdate, false),
    updateChannel: oneOf(s.updateChannel, UPDATE_CHANNEL, "stable"),
    createdAt: date(s.createdAt),
    updatedAt: date(s.updatedAt),
    updatedBy: str(s.updatedBy),
  };
}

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
      return asUserSettings(data);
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
      return asAdminSettings(data);
    },
    staleTime: 60_000,
  });
}

/**
 * The deployment tier. Owner-only on the backend, so callers gate it by role
 * rather than firing it and swallowing a 403.
 *
 * It had no read at all: `useSettings` loaded user and admin settings and left
 * `ownerSettings` null forever, so the owner page could only ever render its
 * "still loading" notice.
 */
export function ownerSettingsQuery() {
  return queryOptions({
    queryKey: settingsKeys.owner,
    queryFn: async () => {
      const { data, error } = await api.settings.owner.get();
      if (error) throw asApiError(error);
      return asOwnerSettings(data);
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
      return asUserSettings(data);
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
      return asAdminSettings(data);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(settingsKeys.admin(tenantId), updated);
    },
  });
}

export function useUpdateOwnerSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (updates: Partial<OwnerSettings>) => {
      const { data, error } = await api.settings.owner.patch(updates);
      if (error) throw asApiError(error);
      return asOwnerSettings(data);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(settingsKeys.owner, updated);
    },
  });
}
