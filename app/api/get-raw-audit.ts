import { api } from "@/lib/eden";
import { isRecord } from "@/lib/queries/eden";
import { num, rec, str } from "@/lib/queries/narrow";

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

  const { data, error } = await api.audit.raw({ query_id: queryId }).get({
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    // The server sends `no-store`; this keeps an aggressive client cache from
    // doing the same thing locally.
    fetch: { cache: "no-store" },
  });

  const body: Record<string, unknown> = isRecord(data)
    ? (data as Record<string, unknown>)
    : {};

  if (!error && body.success === true && isRecord(body.audit)) {
    const audit = rec(body.audit);
    return {
      status: "ok",
      audit: {
        query_id: str(audit.query_id),
        conversation_id: str(audit.conversation_id),
        tool: str(audit.tool),
        provider: str(audit.provider),
        model: str(audit.model),
        prompt: str(audit.prompt),
        response: str(audit.response),
        context_records: num(audit.context_records),
        context_chars: num(audit.context_chars),
        created_at: str(audit.created_at),
        expires_in_seconds: num(audit.expires_in_seconds),
      },
    };
  }

  return {
    status: "unavailable",
    reason:
      typeof body.error === "string"
        ? body.error
        : error
          ? `http_${(error as { status?: number }).status ?? "network"}`
          : "network",
    message: typeof body.message === "string" ? body.message : "",
  };
}
