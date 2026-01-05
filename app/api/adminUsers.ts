import { host } from "@/app/components/host";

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

// The /admin/users* endpoints are OWNER-only and verify the Bearer JWT
// against the fresh DB row, so we always send the login token.
function authHeaders(): HeadersInit {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function getAdminUsers(): Promise<{
  success: boolean;
  users: AdminUser[];
  message?: string;
}> {
  try {
    const response = await fetch(`${host}/admin/users`, {
      headers: authHeaders(),
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
      return {
        success: false,
        users: [],
        message: data.message ?? `Failed to load users (${response.status})`,
      };
    }
    return data;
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
    const response = await fetch(`${host}/admin/users/${user_id}/role`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({ role }),
    });
    const data = await response.json();
    return {
      success: !!data.success,
      message: data.message,
      user: data.user,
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
    const response = await fetch(`${host}/admin/users/${user_id}/status`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    });
    const data = await response.json();
    return {
      success: !!data.success,
      message: data.message,
      user: data.user,
    };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : String(error),
    };
  }
}
