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
    return body as unknown as { success: boolean; users: AdminUser[]; message?: string };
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
      user: isRecord(body.user) ? (body.user as unknown as AdminUser) : undefined,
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
      user: isRecord(body.user) ? (body.user as unknown as AdminUser) : undefined,
    };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : String(error),
    };
  }
}
