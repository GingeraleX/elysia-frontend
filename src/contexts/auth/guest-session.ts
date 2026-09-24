/**
 * What to do with the answer to "as a guest".
 *
 * The button used to drop the credential: the visitor browsed the showcase
 * collections with a device fingerprint and no account, and the ERP was closed
 * to that identity by design — the credential allowlist is matched by user id,
 * and a fingerprint is in no allowlist. A deployment can back the button with a
 * real account instead: the backend answers with a session for the demo
 * account, and the visitor lands in the tenant's own configuration.
 *
 * Two outcomes, and they are decided by the answer rather than by the caller:
 *
 *   account — the server issued a session. The browser holds the token and
 *             opens the identity it names, exactly as it does for a sign-in.
 *   guest   — there is no session to adopt: the deployment has no demo
 *             account, or the request failed. The credential is dropped and
 *             the visitor keeps the token-less guest scope.
 *
 * A pure function, so the ladder can be read — and tested — without a browser,
 * a server or a token. The case that matters is the second one: a deployment
 * without a demo account must still let a visitor in.
 */
import type { SessionUser } from "@/lib/auth";

/** What the backend answered to the guest-session request. */
export interface GuestSessionResponse {
  access_token?: string;
  user?: SessionUser;
}

/** What the app does with the answer. */
export type GuestSessionDecision =
  /** Adopt the session the server issued. */
  | { readonly kind: "account"; readonly token: string; readonly user: SessionUser }
  /** Keep the token-less guest scope. */
  | { readonly kind: "guest" };

/**
 * The decision, as a function of what the server answered.
 *
 * A token without an identity is not a session: the browser would store a
 * credential it cannot name, and every tenant-scoped read would answer with
 * an identity nobody holds.
 */
export function decideGuestSession(
  response: GuestSessionResponse | null | undefined,
): GuestSessionDecision {
  const token = response?.access_token?.trim();
  if (!token || !response?.user) return { kind: "guest" };
  return { kind: "account", token, user: response.user };
}
