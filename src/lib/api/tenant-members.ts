/**
 * Client for /admin/tenant/invites and the tenant member writes — the admin's
 * invite links and the approve/reject/remove controls of the Access panel.
 *
 * An invite is an open link: anyone holding it may register into the tenant,
 * landing PENDING until the admin approves them. The plaintext token comes
 * back exactly once, at creation; the list never carries it.
 *
 * Every route is gated to a tenant admin on their own tenant, and the member
 * writes refuse anything but a simple USER of that tenant. Rows are decoded
 * rather than asserted, the same discipline as `collection-access.ts`.
 */

import { api } from "@/lib/eden";
import { edenBody, edenDelete, edenStatus } from "@/lib/queries/eden";
import { authHeaders } from "@/lib/auth-headers";
import { list, oneOf, rec, str, iso } from "@/lib/queries/narrow";

export const INVITE_STATES = ["active", "used", "revoked", "expired"] as const;
export type InviteState = (typeof INVITE_STATES)[number];

/** One invite link's lifecycle — never the token itself. */
export interface TenantInvite {
  id: string;
  state: InviteState;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
}

/** The freshly minted link: the only place the plaintext token ever appears. */
export interface CreatedInvite {
  id: string;
  token: string;
  expiresAt: string;
}

export type MemberStatus = "PENDING" | "APPROVED" | "REJECTED";

/**
 * A wire timestamp as an ISO string. Eden's treaty parser revives the backend's
 * ISO strings into Date objects before the decoder sees them, so a string-only
 * read would drop them to "" and the panel would render "Invalid Date". Accept
 * both shapes; anything else (a number, an object) is not a timestamp we keep.
 */
function timestamp(value: unknown): string {
  return value instanceof Date || typeof value === "string" ? iso(value) : "";
}

export function asTenantInvite(value: unknown): TenantInvite | null {
  const row = rec(value);
  const id = str(row.id);
  if (!id) return null;
  return {
    id,
    state: oneOf(row.state, INVITE_STATES, "expired"),
    createdAt: timestamp(row.createdAt),
    expiresAt: timestamp(row.expiresAt),
    usedAt: timestamp(row.usedAt) || null,
    revokedAt: timestamp(row.revokedAt) || null,
  };
}

function errorOf(body: Record<string, unknown>, error: unknown, fallback: string): string {
  if (typeof body.error === "string" && body.error) return body.error;
  if (typeof body.message === "string" && body.message) return body.message;
  if (error) return `HTTP ${edenStatus(error) ?? "network"}`;
  return fallback;
}

/** Mint a link. The returned token is shown once and never retrievable again. */
export async function createTenantInvite(): Promise<{
  success: boolean;
  invite?: CreatedInvite;
  error?: string;
}> {
  try {
    const { data, error } = await api.admin.tenant.invites.post(undefined, {
      headers: authHeaders(),
    });
    const body = edenBody(data, error);
    if (error || body.success !== true) {
      return { success: false, error: errorOf(body, error, "Failed to create invite") };
    }
    const invite = rec(body.invite);
    const id = str(invite.id);
    const token = str(invite.token);
    if (!id || !token) return { success: false, error: "Invite response missing its token" };
    return { success: true, invite: { id, token, expiresAt: iso(invite.expiresAt) } };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/** The tenant's invites and what became of each. */
export async function getTenantInvites(): Promise<{
  success: boolean;
  invites: TenantInvite[];
  error?: string;
}> {
  try {
    const { data, error } = await api.admin.tenant.invites.get({ headers: authHeaders() });
    const body = edenBody(data, error);
    if (error || body.success !== true) {
      return { success: false, invites: [], error: errorOf(body, error, "Failed to load invites") };
    }
    return { success: true, invites: list(body.invites, asTenantInvite) };
  } catch (error) {
    return {
      success: false,
      invites: [],
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Revoke an unused link. */
export async function revokeTenantInvite(
  inviteId: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const { data, error } = await edenDelete(api.admin.tenant.invites({ invite_id: inviteId }));
    const body = edenBody(data, error);
    if (error || body.success !== true) {
      return { success: false, error: errorOf(body, error, "Failed to revoke invite") };
    }
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/** Approve / reject / re-queue a simple member of the caller's tenant. */
export async function updateMemberStatus(
  userId: string,
  status: MemberStatus,
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const { data, error } = await api.admin.tenant
      .users({ user_id: userId })
      .status.patch({ status }, { headers: authHeaders() });
    const body = edenBody(data, error);
    if (error || body.success !== true) {
      return { success: false, error: errorOf(body, error, "Failed to update member") };
    }
    return { success: true, message: typeof body.message === "string" ? body.message : undefined };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/** Remove a member: account, membership, transcripts and votes. */
export async function removeTenantMember(
  userId: string,
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const { data, error } = await edenDelete(api.admin.tenant.users({ user_id: userId }));
    const body = edenBody(data, error);
    if (error || body.success !== true) {
      return { success: false, error: errorOf(body, error, "Failed to remove member") };
    }
    return { success: true, message: typeof body.message === "string" ? body.message : undefined };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}
