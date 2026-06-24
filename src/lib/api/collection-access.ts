/**
 * Client for /admin/collections/access — the admin's per-user collection grants.
 *
 * The priority admin page: which members of the space may read which collections.
 * A collection with no grants is open to the whole tenant; the first grant
 * restricts it to exactly the listed users, and the collection read routes enforce
 * that, so a restricted collection disappears from the Data page and the chat
 * source picker for everyone but the grantees.
 *
 * Every route is gated to a tenant admin (ADMIN or OWNER) on their own tenant; the
 * Bearer JWT is re-read against the PostgreSQL row server-side, so each call sends
 * the shared auth headers. The rows are decoded rather than asserted, so a renamed
 * column fails loudly here instead of blanking the matrix.
 */

import { api } from "@/lib/eden";
import { edenStatus, isRecord } from "@/lib/queries/eden";
import { authHeaders } from "@/lib/auth-headers";
import { bool, list, num, rec, str, strArray } from "@/lib/queries/narrow";

/** One member of the caller's tenant — a column of the access matrix. */
export interface TenantUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  /** Approval gate: PENDING members cannot sign in yet. Absent reads APPROVED. */
  status: string;
  /** Super-admin allowlist accounts are flagged so the UI can mark them. */
  locked?: boolean;
}

/** One collection and the users allowed to read it. */
export interface CollectionAccess {
  /** The canonical registry name the grant is addressed by. */
  name: string;
  display_name: string;
  record_count: number;
  status: string;
  /** False when no grants are recorded — open to the whole tenant. */
  restricted: boolean;
  allowedUserIds: string[];
}

export function asTenantUser(value: unknown): TenantUser | null {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  const email = str(value.email);
  if (!id || !email) return null;
  return {
    id,
    email,
    name: typeof value.name === "string" ? value.name : null,
    role: str(value.role),
    status: str(value.status, "APPROVED"),
    locked: typeof value.locked === "boolean" ? value.locked : undefined,
  };
}

export function asCollectionAccess(value: unknown): CollectionAccess | null {
  if (!isRecord(value)) return null;
  const name = str(value.name);
  if (!name) return null;
  return {
    name,
    display_name: str(value.display_name, name),
    record_count: num(value.record_count),
    status: str(value.status),
    restricted: bool(value.restricted, false),
    allowedUserIds: strArray(value.allowedUserIds),
  };
}

function errorOf(body: Record<string, unknown>, error: unknown, fallback: string): string {
  if (typeof body.error === "string" && body.error) return body.error;
  if (error) return `HTTP ${edenStatus(error) ?? "network"}`;
  return fallback;
}

/** The accounts of the caller's tenant. */
export async function getTenantUsers(): Promise<{
  success: boolean;
  users: TenantUser[];
  error?: string;
}> {
  try {
    const { data, error } = await api.admin.tenant.users.get({ headers: authHeaders() });
    const body = rec(data);
    if (error || body.success !== true) {
      return { success: false, users: [], error: errorOf(body, error, "Failed to load members") };
    }
    return { success: true, users: list(body.users, asTenantUser) };
  } catch (error) {
    return {
      success: false,
      users: [],
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/** The tenant's collections, each with its allow-list. */
export async function getCollectionAccess(): Promise<{
  success: boolean;
  collections: CollectionAccess[];
  error?: string;
}> {
  try {
    const { data, error } = await api.admin.collections.access.get({ headers: authHeaders() });
    const body = rec(data);
    if (error || body.success !== true) {
      return {
        success: false,
        collections: [],
        error: errorOf(body, error, "Failed to load access"),
      };
    }
    return { success: true, collections: list(body.collections, asCollectionAccess) };
  } catch (error) {
    return {
      success: false,
      collections: [],
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Replace one collection's allow-list. An empty list reopens it to the tenant. */
export async function setCollectionAccess(
  name: string,
  userIds: string[],
): Promise<{ success: boolean; allowedUserIds: string[]; restricted: boolean; error?: string }> {
  try {
    const { data, error } = await api.admin
      .collections({ name })
      .access.put({ userIds }, { headers: authHeaders() });
    const body = rec(data);
    if (error || body.success !== true) {
      return {
        success: false,
        allowedUserIds: [],
        restricted: false,
        error: errorOf(body, error, "Failed to save access"),
      };
    }
    return {
      success: true,
      allowedUserIds: strArray(body.allowedUserIds),
      restricted: bool(body.restricted, false),
    };
  } catch (error) {
    return {
      success: false,
      allowedUserIds: [],
      restricted: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
