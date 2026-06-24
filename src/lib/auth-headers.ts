/**
 * Request headers for the API clients.
 *
 * The backend derives tenancy from a verified bearer token — not from the
 * `:user_id` in a path — so every tenant-scoped call has to carry it. A guest
 * has no token in storage, so this returns the JSON content type alone and the
 * server answers in the guest scope.
 */
import { documentLocale } from "./i18n/paths";

export function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

/**
 * The interface language, so server-side messages arrive localized.
 *
 * The document's <html lang> is the source: the localization provider keeps it
 * in sync with the chosen language on every switch. Reading a localStorage key
 * instead once sent nothing at all — no code ever wrote the key it asked for.
 */
export function localeHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  return { "Accept-Language": documentLocale() };
}
