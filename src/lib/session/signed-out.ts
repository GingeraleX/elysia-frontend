/**
 * The notice a sign-out leaves behind for the landing page.
 *
 * Signing out crosses a document boundary: the workspace at "/app" is replaced
 * by the landing page at "/". Anything the landing page has to know about the
 * sign-out has to survive that crossing, and there are two ways to carry it:
 *
 *   1. A query parameter on the landing address. It would put `?signedOut=1` on
 *      the marketing page's URL — a URL that is deliberately canonical (the
 *      paths module collapses every locale onto one address), shared, copied and
 *      indexed. A visitor who followed such a link would be told they had been
 *      signed out by someone else's sign-out.
 *   2. The tab's own session storage. It survives the navigation, it is not in
 *      the address, and it dies with the tab.
 *
 * The second one it is. The notice is read once and cleared on the way out, so
 * a refresh does not repeat it.
 */

/** What the sign-out was: an account signing out, or a guest leaving guest mode. */
export type SignOutKind = "account" | "guest";

/** Where the notice waits for the landing page. */
export const SIGN_OUT_NOTICE_KEY = "signOutNotice";

/** Whether a stored value names a sign-out the application knows about. */
function isSignOutKind(value: string | null): value is SignOutKind {
  return value === "account" || value === "guest";
}

/**
 * Leave the notice for the landing page.
 *
 * Called before the navigation, while the tab is still the workspace.
 */
export function rememberSignOut(kind: SignOutKind): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(SIGN_OUT_NOTICE_KEY, kind);
  } catch {
    // A tab that refuses storage gets a landing page without the notice.
  }
}

/**
 * Take the notice, if one is waiting.
 *
 * Reading it clears it: the notice describes one sign-out, not the state of the
 * tab, so the next reload of the landing page must not raise it again.
 */
export function takeSignOutNotice(): SignOutKind | null {
  if (typeof window === "undefined") return null;

  try {
    const value = window.sessionStorage.getItem(SIGN_OUT_NOTICE_KEY);
    window.sessionStorage.removeItem(SIGN_OUT_NOTICE_KEY);
    return isSignOutKind(value) ? value : null;
  } catch {
    return null;
  }
}
