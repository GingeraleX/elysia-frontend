import { clearStoredSession } from "@/lib/auth";
import { appUrl, documentLocale } from "@/lib/i18n/paths";

/**
 * The one place a 401 ends a session.
 *
 * There used to be exactly one global 401 handler, and it lived in the raw
 * `fetch` client (`ApiClient`). Every tenant-scoped read goes through Eden
 * instead, and Eden had no 401 policy at all — so a token that expired
 * *mid-session* kept a workspace that looked signed in and refused every read
 * inside it, and the cached-session path had nothing to notice it with. Both
 * clients now come through here, so "the token is dead" has one meaning and
 * one place that acts on it.
 */

/**
 * The paths whose 401 is not a dead session.
 *
 * `/auth/login` and `/auth/register` answer "wrong credentials" — the form has
 * to show that, so the session must not be torn down under it.
 *
 * `/auth/session` is the startup probe, whose 401 *is* the answer to "is this
 * a session?". The AuthContext owns that decision and acts on it (it throws
 * the cache away and shows the sign-in screen); letting the interceptor answer
 * it as well would navigate away from the document that is already rendering
 * the sign-in screen — and, on the marketing page, away from the marketing
 * page.
 */
export const AUTH_EXEMPT_PATHS = ["/auth/login", "/auth/register", "/auth/session"] as const;

/**
 * The routes whose 401 is content for the caller to render.
 *
 * `GET /audit/raw/:query_id` answers "not signed in" directly to the raw-audit
 * panel. Ending the whole session here would take the visitor away before the
 * panel can display the server's own refusal.
 */
export const INLINE_REFUSAL_PATHS = ["/audit/raw"] as const;

/** Whether a path is one of the routes that answer about the session itself. */
export function isAuthExemptPath(path: string): boolean {
  return AUTH_EXEMPT_PATHS.some((exempt) => path === exempt || path.startsWith(`${exempt}/`));
}

/** Whether the caller owns the decision to turn this refusal into a message. */
export function isInlineRefusalPath(path: string): boolean {
  return INLINE_REFUSAL_PATHS.some((refusal) => path === refusal || path.startsWith(`${refusal}/`));
}

/**
 * The policy: a 401 discards the session, except where the answer belongs to
 * the form, the session probe, or the component that requested it.
 */
export function shouldDiscardSession(path: string, status: number): boolean {
  return status === 401 && !isAuthExemptPath(path) && !isInlineRefusalPath(path);
}

/**
 * The path of a request, whatever shape the caller handed to `fetch`.
 *
 * The Eden client calls its `fetcher` with the URL it built, so the policy
 * needs the path rather than the whole address; in proxy mode the address is
 * relative ("/auth/login"), which is why this resolves against a dummy origin.
 */
export function requestPath(input: RequestInfo | URL): string {
  const raw = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
  try {
    return new URL(raw, "http://localhost").pathname;
  } catch {
    return raw;
  }
}

/**
 * Forget the session and land on the sign-in screen.
 *
 * The navigation is a real document load, not a history patch: the sign-in
 * screen is a view inside the workspace document, but everything the previous
 * account filled — the collections, the conversations, the caches — belongs to
 * that account, and only a reload drops it.
 */
export function discardSessionAndGoToLogin(): void {
  clearStoredSession();
  if (typeof window === "undefined") return;
  window.location.assign(appUrl(documentLocale(), "login"));
}
