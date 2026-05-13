/**
 * Which user id the current session represents, without touching React.
 *
 * Three sources are consulted in this exact priority order, and the
 * order matters because it decides who owns a persisted config when
 * two identities share a browser:
 *
 *   1. `storedUserId` — the id the auth flow wrote into localStorage
 *      directly. Wins over anything inside the token because it is
 *      what the AuthContext believes the caller to be; a token issued
 *      for an older account does not override it.
 *   2. The JWT payload's `userId`, then `sub` — a token issued for a
 *      signed-in caller. Base64url-decoded without verification; the
 *      shape here is a *routing* hint, not an authorization decision,
 *      so a malformed token simply falls through. The real claim
 *      check happens server-side on every API call.
 *   3. `deviceId` — the fingerprint, used for guests and for any
 *      caller whose token did not parse.
 *
 * A server render has no `window`, so `null` is returned for it and
 * the caller decides what to do; the hook that wraps this treats a
 * null as "identity unknown, do not fetch yet".
 *
 * Extracted from `session-context.tsx` so the branch ladder — the
 * piece that silently switched a signed-in user back to guest scope
 * every time a token arrived without a `userId` field — is a
 * characterizable pure function rather than a closure inside a
 * useEffect.
 */
export interface IdentityInputs {
  /** Raw JWT string, or null when the caller is not authenticated. */
  readonly authToken: string | null;
  /** The user id AuthContext wrote to localStorage, if any. */
  readonly storedUserId: string | null;
  /** The device fingerprint, used as the guest fallback. */
  readonly deviceId: string | null;
  /** Whether the caller explicitly asked to be treated as a guest. */
  readonly guestMode: boolean;
}

export function resolveUserId(inputs: IdentityInputs): string | null {
  const { authToken, storedUserId, deviceId, guestMode } = inputs;

  // Guest mode short-circuits the JWT path even when a stale token is
  // still in localStorage: the app is not authenticated, so a leftover
  // token must not quietly promote the caller into a tenant.
  if (guestMode) return deviceId;
  if (!authToken) return deviceId;

  // The stored id is what the app believes it is, so it wins over
  // anything inside the token.
  if (storedUserId) return storedUserId;

  const payload = decodeJwtPayload(authToken);
  if (!payload) return deviceId;
  if (typeof payload.userId === "string") return payload.userId;
  if (typeof payload.sub === "string") return payload.sub;
  return deviceId;
}

/**
 * Decodes the JWT payload section, returning null on any malformed
 * input. Deliberately does not verify the signature — nothing here
 * trusts the value for authorization, only for routing.
 */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  const encoded = parts[1];
  if (!encoded) return null;
  try {
    const parsed = JSON.parse(atob(encoded));
    return parsed !== null && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
