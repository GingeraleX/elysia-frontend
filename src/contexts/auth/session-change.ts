/**
 * Which news from another tab is news about the session.
 *
 * The workspace can be open twice, and signing in in one of them changes the
 * credential the other one is holding. The session identity layer already
 * listens for that and re-reads the tenant's data; the account the avatar names
 * has to move with it, or the tab shows a guest while it reads an account.
 *
 * A sign-in writes half a dozen keys and the browser delivers one event for
 * each. Only the credential and the guest flag change the answer to "who is
 * this?" — the identity keys beside them are written from the same sign-in, and
 * reacting to them would ask the server the same question another five times,
 * with the answers free to come back in any order.
 */

/** The keys whose change means the session itself may have changed. */
const SESSION_KEYS = new Set(["auth_token", "guest_mode"]);

/**
 * Whether a `storage` event should send the session back to the server.
 *
 * A null key is `localStorage.clear()`, which takes the credential with it.
 */
export function isSessionChange(key: string | null): boolean {
  return key === null || SESSION_KEYS.has(key);
}

/** What the browser is holding: an account, a guest, or no session at all. */
export type StoredSession = "account" | "guest" | "none";

/**
 * Read the session, and settle the one contradiction storage can hold.
 *
 * A credential and the guest flag can be set at the same time — one tab signs
 * in while another is a guest — and the credential wins: the caller signed in,
 * so the flag is stale and is cleared. Two listeners in this tab read storage
 * on the same event, and applying the rule here is what stops the answer from
 * depending on which of them registered first.
 */
export function readStoredSession(): StoredSession {
  const token = localStorage.getItem("auth_token");
  const guest = localStorage.getItem("guest_mode") === "true";

  if (token) {
    if (guest) localStorage.removeItem("guest_mode");
    return "account";
  }
  return guest ? "guest" : "none";
}
