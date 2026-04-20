import { ApiError } from "@/lib/api-client";

/** Human message for a failed Eden call, without leaking the error object. */
export function edenMessage(error: unknown): string {
  if (!error) return "";
  const value = (error as { value?: unknown }).value;
  if (value && typeof value === "object") {
    const record = value as { error?: unknown; message?: unknown; detail?: unknown };
    for (const candidate of [record.error, record.message, record.detail]) {
      if (typeof candidate === "string" && candidate) return candidate;
    }
  }
  const status = (error as { status?: number }).status;
  return status ? `HTTP ${status}` : "Request failed";
}

/** The status has to survive into TanStack's retry predicate. */
export function asApiError(error: unknown): ApiError {
  const status = (error as { status?: number }).status;
  return new ApiError(edenMessage(error), status, (error as { value?: unknown }).value);
}

/** Narrow an Eden payload whose handler returns a raw Response. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
