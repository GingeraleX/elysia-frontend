import { ApiError } from "@/lib/api-client";
import { authHeaders } from "@/lib/auth-headers";

/** Human message for a failed Eden call, without leaking the error object. */
export function edenMessage(error: unknown): string {
  if (!error) return "";
  const record = isRecord(error) ? error : {};
  const value = record.value;
  if (isRecord(value)) {
    for (const candidate of [value.error, value.message, value.detail]) {
      if (typeof candidate === "string" && candidate) return candidate;
    }
  }
  const status = record.status;
  return typeof status === "number" && status ? `HTTP ${status}` : "Request failed";
}

/** The HTTP status a failed Eden call carried, if any — read, not asserted. */
export function edenStatus(error: unknown): number | undefined {
  const record = isRecord(error) ? error : {};
  return typeof record.status === "number" ? record.status : undefined;
}

/** The status has to survive into TanStack's retry predicate. */
export function asApiError(error: unknown): ApiError {
  const record = isRecord(error) ? error : {};
  return new ApiError(edenMessage(error), edenStatus(error), record.value);
}

/** Narrow an Eden payload whose handler returns a raw Response. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * The body of an Eden call, whichever half of the tuple carries it.
 *
 * Eden v1.4.9 populates `data` on a success and `error.value` on a failure —
 * never both. A client that reads only `data` therefore discards the server's
 * explanation on every non-2xx, and the user is left with a generic message
 * instead of the reason the server actually gave.
 */
export function edenBody(data: unknown, error: unknown): Record<string, unknown> {
  if (isRecord(data)) return data;
  const value = isRecord(error) ? error.value : undefined;
  return isRecord(value) ? value : {};
}

/**
 * Make a DELETE call as the signed-in caller.
 *
 * Eden reads a DELETE's headers from its second argument — the first is the
 * body — so `.delete({ headers })` posts the headers as JSON and sends no
 * Authorization at all. The backend then resolves a guest, refuses the write,
 * and the button that made the call appears to do nothing. No DELETE route in
 * this backend takes a body, so the first argument is always undefined and the
 * order is written here once rather than at every call site.
 */
export function edenDelete<Options extends { headers?: object }, Result>(
  route: { delete: (body: undefined, options?: Options) => Promise<Result> },
  options?: Options,
): Promise<Result> {
  const merged: Options = Object.assign({}, options, {
    headers: { ...options?.headers, ...authHeaders() },
  });
  return route.delete(undefined, merged);
}
