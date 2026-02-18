import { host } from "@/app/components/host";

/**
 * Raw-turn audit for one query.
 *
 * This is the only place the frontend asks for raw material, and it goes
 * through the authenticated REST endpoint with the same bearer token every
 * other API call uses — never the query socket, never a saved transcript. The
 * backend decides whether the caller may read it at all; this module reports
 * what it decided instead of assuming a shape.
 *
 * Every failure carries the backend's already-localized `message`, so the panel
 * can show "expired" or "disabled" in the interface language without inventing
 * a second translation table for states the server owns.
 */

export type RawAudit = {
  query_id: string;
  conversation_id: string;
  tool: string;
  provider: string;
  model: string;
  prompt: string;
  response: string;
  context_records: number;
  context_chars: number;
  created_at: string;
  expires_in_seconds: number;
};

export type RawAuditState =
  | { status: "ok"; audit: RawAudit }
  /** Everything the backend refused: unauthenticated, not approved, wrong
   *  tenant, capability off, or the turn aged out of the buffer. */
  | { status: "unavailable"; reason: string; message: string };

export async function getRawAudit(queryId: string): Promise<RawAuditState> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;

  try {
    const response = await fetch(
      `${host}/audit/raw/${encodeURIComponent(queryId)}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        // The server sends `no-store`; this keeps an aggressive client cache
        // from doing the same thing locally.
        cache: "no-store",
      }
    );

    const data = (await response.json().catch(() => null)) as
      | { success?: boolean; audit?: RawAudit; error?: string; message?: string }
      | null;

    if (response.ok && data?.success && data.audit) {
      return { status: "ok", audit: data.audit };
    }

    return {
      status: "unavailable",
      reason: data?.error || `http_${response.status}`,
      message: data?.message || "",
    };
  } catch {
    return { status: "unavailable", reason: "network", message: "" };
  }
}
