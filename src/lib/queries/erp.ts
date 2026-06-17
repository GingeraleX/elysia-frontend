"use client";

import {
  mutationOptions,
  queryOptions,
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { isErpSettings, type ErpSettings, type ErpConnection } from "@enviria/contracts";
import { api } from "@/lib/eden";
import { authHeaders } from "@/lib/auth-headers";
import { getAdminUsers } from "@/lib/api/admin-users";
import { edenStatus, isRecord } from "./eden";

export const erpKeys = {
  settings: (ownerId: string, targetUserId?: string) =>
    targetUserId
      ? (["settings", "owner", "erp", ownerId, targetUserId] as const)
      : (["settings", "owner", "erp", ownerId] as const),
  users: (ownerId: string, tenantId?: string) =>
    tenantId
      ? (["settings", "owner", "erp-users", ownerId, tenantId] as const)
      : (["settings", "owner", "erp-users", ownerId] as const),
};

/**
 * The request options for an ERP call. With no target the call is exactly the
 * owner's own tenant, as it always was; naming an account adds `?user_id=`, which
 * the backend resolver turns into that account's tenant for an OWNER only.
 */
function erpRequestOptions(targetUserId?: string) {
  return targetUserId
    ? { headers: authHeaders(), query: { user_id: targetUserId } }
    : { headers: authHeaders() };
}

/** Never retain an error envelope: validation errors can contain submitted API keys. */
function requestError(error: unknown): Error {
  const status = edenStatus(error);
  return new Error(
    status === 401 || status === 403 ? "settings.erp.accessDenied" : "settings.erp.requestFailed",
  );
}

export function decodeErpSettings(data: unknown): ErpSettings {
  if (!isRecord(data) || !isErpSettings(data.erp)) throw new Error("settings.erp.invalidResponse");
  return {
    ...data.erp,
    connections: data.erp.connections.map((connection) => ({
      ...connection,
      credentials: connection.credentials.map((credential) => ({
        ...credential,
        apiKey: credential.apiKey.startsWith("****")
          ? credential.apiKey
          : credential.apiKey
            ? "****"
            : "",
      })),
    })),
  };
}

export function erpQuery(ownerId: string, targetUserId?: string) {
  return queryOptions({
    queryKey: erpKeys.settings(ownerId, targetUserId),
    queryFn: async () => {
      try {
        const { data, error } = await api.settings.owner.erp.get(erpRequestOptions(targetUserId));
        if (error) throw requestError(error);
        return decodeErpSettings(data);
      } catch (error) {
        throw safeError(error);
      }
    },
    retry: false,
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
}

export function erpUsersQuery(ownerId: string, tenantId?: string) {
  return queryOptions({
    queryKey: erpKeys.users(ownerId, tenantId),
    queryFn: async () => {
      const result = await getAdminUsers();
      if (!result.success) throw new Error("settings.erp.usersFailed");
      // The admin list spans the deployment; an inspector targeting one tenant
      // assigns ERP access only to that tenant's users.
      return tenantId ? result.users.filter((user) => user.tenantId === tenantId) : result.users;
    },
    retry: false,
    gcTime: 0,
  });
}

function safeError(error: unknown): Error {
  if (
    error instanceof Error &&
    [
      "settings.erp.accessDenied",
      "settings.erp.requestFailed",
      "settings.erp.invalidResponse",
    ].includes(error.message)
  )
    return error;
  return new Error("settings.erp.requestFailed");
}

export function erpMutationOptions(client: QueryClient, ownerId: string, targetUserId?: string) {
  return mutationOptions({
    mutationFn: async (erp: ErpSettings) => {
      try {
        const { data, error } = await api.settings.owner.erp.patch(
          { erp },
          erpRequestOptions(targetUserId),
        );
        if (error) throw requestError(error);
        return decodeErpSettings(data);
      } catch (error) {
        throw safeError(error);
      }
    },
    gcTime: 0,
    onSuccess: async (erp) => {
      client.setQueryData(erpKeys.settings(ownerId, targetUserId), erp);
      await client.invalidateQueries({ queryKey: erpKeys.settings(ownerId, targetUserId) });
    },
  });
}

export function useSaveErp(ownerId: string, targetUserId?: string) {
  return useMutation(erpMutationOptions(useQueryClient(), ownerId, targetUserId));
}

export interface ErpTestResult {
  success: boolean;
  userId?: number;
  companyIds?: number[];
  error?: string;
}

export async function testErpConnection(
  input: {
    connection: ErpConnection;
    credentialId: string;
  },
  targetUserId?: string,
): Promise<ErpTestResult> {
  try {
    const { data, error } = await api.settings.owner.erp.test.post(
      input,
      erpRequestOptions(targetUserId),
    );
    if (error) throw requestError(error);
    if (!isRecord(data) || !("success" in data) || typeof data.success !== "boolean")
      throw new Error("settings.erp.invalidResponse");
    // This failure text is an explicit result, not an HTTP validation envelope.
    // Strip submitted secrets even if a remote server accidentally reflected one.
    let message = typeof data.error === "string" ? data.error : undefined;
    for (const credential of input.connection.credentials) {
      if (credential.apiKey && credential.apiKey !== "****")
        message = message?.split(credential.apiKey).join("[redacted]");
    }
    return {
      success: data.success,
      ...(typeof data.userId === "number" ? { userId: data.userId } : {}),
      ...(Array.isArray(data.companyIds) &&
      data.companyIds.every((id): id is number => typeof id === "number")
        ? { companyIds: data.companyIds }
        : {}),
      ...(message ? { error: message } : {}),
    };
  } catch (error) {
    throw safeError(error);
  }
}

/** Testing is read-only: no settings invalidation and no implied save. */
export function useTestErp(targetUserId?: string) {
  return useMutation({
    mutationFn: (input: { connection: ErpConnection; credentialId: string }) =>
      testErpConnection(input, targetUserId),
    gcTime: 0,
  });
}
