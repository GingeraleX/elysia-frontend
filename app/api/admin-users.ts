import { api } from "@/lib/eden";
import { isRecord } from "@/lib/queries/eden";
import { authHeaders } from "@/app/lib/auth-headers";

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  tenantId: string | null;
  role: string;
  createdAt: string;
  /** Approval gate: PENDING accounts can register but cannot sign in. */
  status?: string;
  approvedAt?: string | null;
  approvedBy?: string | null;
  /** True for super-admin allowlist accounts — their role cannot be changed. */
  locked?: boolean;
}

export type AdminRole = "USER" | "ADMIN" | "OWNER";
export type AdminStatus = "PENDING" | "APPROVED" | "REJECTED";

// The /admin/users* endpoints are OWNER-only and verify the Bearer JWT against
// the fresh DB row, so every call sends the shared auth headers. The local copy
// this file used to carry returned HeadersInit, which Eden's `headers` option
// does not accept.

/**
 * One account row, decoded from the JSON the route sends.
 *
 * `body as unknown as AdminUser` asserted the row's shape at three call sites; a
 * renamed column then rendered an empty cell instead of failing. `id` and `email`
 * are the only fields the table cannot do without, so a row missing either is
 * dropped rather than shown blank.
 */
function asAdminUser(value: unknown): AdminUser | null {
  if (!isRecord(value)) return null;
  const id = typeof value.id === "string" ? value.id : "";
  const email = typeof value.email === "string" ? value.email : "";
  if (!id || !email) return null;
  return {
    id,
    email,
    name: typeof value.name === "string" ? value.name : null,
    tenantId: typeof value.tenantId === "string" ? value.tenantId : null,
    role: typeof value.role === "string" ? value.role : "",
    createdAt: typeof value.createdAt === "string" ? value.createdAt : "",
    status: typeof value.status === "string" ? value.status : undefined,
    approvedAt: typeof value.approvedAt === "string" ? value.approvedAt : null,
    approvedBy: typeof value.approvedBy === "string" ? value.approvedBy : null,
    locked: typeof value.locked === "boolean" ? value.locked : undefined,
  };
}

function asAdminUsers(value: unknown): AdminUser[] {
  if (!Array.isArray(value)) return [];
  return value.map(asAdminUser).filter((user): user is AdminUser => user !== null);
}

export async function getAdminUsers(): Promise<{
  success: boolean;
  users: AdminUser[];
  message?: string;
}> {
  try {
    const { data, error } = await api.admin.users.get({ headers: authHeaders() });
    const body: Record<string, unknown> = isRecord(data)
      ? (data as Record<string, unknown>)
      : {};
    if (error || body.success !== true) {
      return {
        success: false,
        users: [],
        message:
          typeof body.message === "string"
            ? body.message
            : error
              ? `Failed to load users (${(error as { status?: number }).status ?? "network"})`
              : "Failed to load users",
      };
    }
    return {
      success: true,
      users: asAdminUsers(body.users),
      message: typeof body.message === "string" ? body.message : undefined,
    };
  } catch (error) {
    return {
      success: false,
      users: [],
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function updateUserRole(
  user_id: string,
  role: AdminRole,
): Promise<{ success: boolean; message?: string; user?: AdminUser }> {
  try {
    const { data } = await api.admin
      .users({ user_id })
      .role.patch({ role }, { headers: authHeaders() });
    const body: Record<string, unknown> = isRecord(data)
      ? (data as Record<string, unknown>)
      : {};
    return {
      success: body.success === true,
      message: typeof body.message === "string" ? body.message : undefined,
      user: asAdminUser(body.user) ?? undefined,
    };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

// Approve / reject a self-registered account. OWNER-only, same shape as
// updateUserRole so the settings screen can treat both controls alike.
export async function updateUserStatus(
  user_id: string,
  status: AdminStatus,
): Promise<{ success: boolean; message?: string; user?: AdminUser }> {
  try {
    const { data } = await api.admin
      .users({ user_id })
      .status.patch({ status }, { headers: authHeaders() });
    const body: Record<string, unknown> = isRecord(data)
      ? (data as Record<string, unknown>)
      : {};
    return {
      success: body.success === true,
      message: typeof body.message === "string" ? body.message : undefined,
      user: asAdminUser(body.user) ?? undefined,
    };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : String(error),
    };
  }
}
