/**
 * What to do with the session the browser restored from localStorage.
 *
 * The workspace used to trust the cache. It read `auth_token` and the identity
 * stored beside it and showed the app, and the first tenant-scoped read was
 * what discovered the token was dead — as a refusal inside a screen that
 * already looked signed in ("it says I'm not authenticated"). The decision
 * therefore belongs here, *before* the workspace is shown, and it is a pure
 * function so its three outcomes can be tested without a browser, a server or
 * a token.
 *
 * The three outcomes are deliberately different from one another:
 *
 *   adopt   — the server confirmed the session and named the account. Its
 *             identity wins over the cached one: the cache can hold a user id
 *             from a previous account (a legacy ObjectId next to a fresh
 *             UUID, in the log that started this), and the server is the only
 *             authority on who the caller is.
 *   discard — the server refused the token. It is expired, revoked or belongs
 *             to an account that is no longer approved, so the session is
 *             thrown away and the user is taken to the sign-in screen.
 *   keep    — the server could not be reached. Nothing is known about the
 *             token, so it is kept: a backend outage must never sign a user
 *             out. The workspace shows its own error instead.
 */

/** The identity the server reports for a live session. */
export interface SessionIdentity {
  /** The account id, as the account row has it. */
  id: string;
  email: string;
  role: string;
  /** The tenant the account belongs to, or "" when it has none. */
  tenantId: string;
}

/** What the server said about the stored token. */
export type SessionProbe =
  /** 200: the token is a live session, described by the account row. */
  | { readonly kind: "valid"; readonly user: SessionIdentity }
  /** 401: the token is not a session — expired, revoked or unapproved. */
  | { readonly kind: "invalid" }
  /** The server could not be reached: nothing is known about the token. */
  | { readonly kind: "unreachable" };

/** What the app does with the restored session. */
export type SessionDecision =
  /** Use the server's identity and write it back over the cached one. */
  | { readonly kind: "adopt"; readonly user: SessionIdentity }
  /** Throw the session away and show the sign-in screen. */
  | { readonly kind: "discard" }
  /** Keep the cached session: the server was unreachable, not refusing. */
  | { readonly kind: "keep" };

/**
 * The decision, as a function of what the probe found.
 *
 * Kept separate from the effect that fetches the probe so the ladder can be
 * read — and tested — on its own: the case that used to be missing is the
 * third one, the unreachable server, and it is the one that must never throw
 * a session away.
 */
export function decideRestoredSession(probe: SessionProbe): SessionDecision {
  if (probe.kind === "valid") return { kind: "adopt", user: probe.user };
  if (probe.kind === "invalid") return { kind: "discard" };
  return { kind: "keep" };
}
