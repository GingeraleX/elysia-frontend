/**
 * Which workspace view an address asks for, once the session is known.
 *
 * The sign-in view is a workspace page only for a guest: the quota dialog
 * sends a guest who hit a limit to ?page=login so they can upgrade. For a
 * signed-in account the same address is a leftover, not a destination —
 * login() writes ?page=chat with history.replaceState, and Next's
 * useSearchParams syncs a tick later, so the workspace used to read the stale
 * ?page=login and paint the sign-in card inside the chat view (over its blob)
 * until the router caught up. Resolving the address against the session is
 * what makes that tick invisible: an account never sees the sign-in view, no
 * matter which copy of the address is read.
 */

/** The views the workspace can show, addressed by ?page=. */
export const WORKSPACE_PAGES = [
  "chat",
  "data",
  "collection",
  "import",
  "settings",
  "elysia",
  "display",
  "login",
  "files",
] as const;

/**
 * The page an address resolves to for the session that holds it.
 *
 * Unknown pages fall back to chat; `login` folds into chat for an account and
 * stays for a guest (or a signed-out visitor). Idempotent: the address effect
 * re-runs on every navigation and session change, so re-resolving an already
 * resolved page must be a no-op rather than drift.
 */
export function resolveWorkspacePage(pageParam: string, hasAccount: boolean): string {
  const known = WORKSPACE_PAGES.some((page) => page === pageParam);
  const page = known ? pageParam : "chat";
  if (page === "login" && hasAccount) return "chat";
  return page;
}
