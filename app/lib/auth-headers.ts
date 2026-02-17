/**
 * Request headers for the API clients.
 *
 * The backend derives tenancy from a verified bearer token — not from the
 * `:user_id` in a path — so every tenant-scoped call has to carry it. A guest
 * has no token in storage, so this returns the JSON content type alone and the
 * server answers in the guest scope.
 */
export function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

/** The interface language, so server-side messages arrive localized. */
export function localeHeaders(): Record<string, string> {
  const lang =
    typeof window !== "undefined" ? localStorage.getItem("language") : null;
  return lang ? { "Accept-Language": lang } : {};
}
