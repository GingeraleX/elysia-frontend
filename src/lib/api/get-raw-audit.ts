import { api } from "@/lib/eden";
import { edenBody, isRecord } from "@/lib/queries/eden";
import { iso, list, maybeOneOf, num, rec, str } from "@/lib/queries/narrow";
import { MODEL_CALL_KINDS, type ModelCallKind } from "@enviria/contracts";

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
 *
 * The kinds of call come from the contract rather than from a list written
 * here: the reader used to carry its own copy of four kinds, and the summary
 * and the re-rank calls the backend records were dropped from the panel
 * without a word.
 */

/**
 * One model call, as it went out and as it came back.
 *
 * The bodies are text rather than `unknown`: the panel shows them verbatim,
 * and a body that cannot be rendered as text has nothing useful to show. The
 * backend has already redacted secrets before storing them.
 */
export type RawAuditCall = {
  id: string;
  kind: ModelCallKind;
  model: string;
  provider: string;
  url: string;
  /** The request body, verbatim. */
  request: string;
  /** The response body, verbatim; empty when the call has not answered yet. */
  response: string;
  started_at: number;
  duration_ms: number;
  /** Why the call failed, when it did. */
  error: string;
};

export type RawAudit = {
  query_id: string;
  conversation_id: string;
  created_at: string;
  expires_in_seconds: number;
  /** The calls in the order the turn made them. */
  calls: RawAuditCall[];
};

export type RawAuditState =
  | { status: "ok"; audit: RawAudit }
  /** Everything the backend refused: unauthenticated, not approved, wrong
   *  tenant, capability off, or the turn aged out of the buffer. */
  | { status: "unavailable"; reason: string; message: string };

/** A body as the text the panel shows. */
function bodyText(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2) ?? "";
}

/**
 * One call, decoded.
 *
 * A call without an id or with a kind this reader does not know is dropped:
 * the contract fixes the kinds, and a body that cannot be attributed to
 * one of them is not evidence of anything.
 */
function decodeCall(value: unknown): RawAuditCall | null {
  const call = rec(value);
  const id = str(call.id);
  if (!id) return null;
  const kind = maybeOneOf(call.kind, MODEL_CALL_KINDS);
  if (kind === undefined) return null;

  return {
    id,
    kind,
    model: str(call.model),
    provider: str(call.provider),
    url: str(call.url),
    request: bodyText(call.request),
    response: bodyText(call.response),
    started_at: num(call.started_at),
    duration_ms: num(call.duration_ms),
    error: str(call.error),
  };
}

/**
 * Decode the backend's answer into a state the panel can render.
 *
 * Split out of `getRawAudit` so the decision is testable without a network.
 * Which half of Eden's `{data, error}` tuple carries the body is the whole
 * question here: a failure body lives in `error.value`, so reading only
 * `data` threw away the server's own wording — "the audit is disabled for
 * this tenant", "this turn has expired" — and left the panel with one
 * generic message for every reason.
 */
export function rawAuditState(data: unknown, error: unknown): RawAuditState {
  const body = edenBody(data, error);

  if (!error && body.success === true && isRecord(body.audit)) {
    const audit = rec(body.audit);
    return {
      status: "ok",
      audit: {
        query_id: str(audit.query_id),
        conversation_id: str(audit.conversation_id),
        created_at: iso(audit.created_at),
        expires_in_seconds: num(audit.expires_in_seconds),
        calls: list(audit.calls, decodeCall),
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

export async function getRawAudit(queryId: string): Promise<RawAuditState> {
  const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;

  const { data, error } = await api.audit.raw({ query_id: queryId }).get({
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    // The server sends `no-store`; this keeps an aggressive client cache from
    // doing the same thing locally.
    fetch: { cache: "no-store" },
  });

  return rawAuditState(data, error);
}
