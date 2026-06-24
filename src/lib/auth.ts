/**
 * The bearer token the app stores at login, or "" when signed out.
 *
 * AuthContext, SessionContext and api-client all write `auth_token`; read it
 * through here so a surface cannot silently 401 itself by guessing the key.
 */
export function getAuthToken(): string {
  if (typeof window === "undefined") return "";

  try {
    return localStorage.getItem("auth_token") ?? "";
  } catch {
    return "";
  }
}

/**
 * The identity the app believes the caller to be.
 *
 * It is a copy: the authority is the account row the backend holds, and
 * `GET /auth/session` is what reconciles the two.
 */
export interface SessionUser {
  id: string;
  email: string;
  role: string;
  tenantId: string;
  tenantName?: string;
}

/**
 * Utility to check if user is authenticated
 */
export function isAuthenticated(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    const token = localStorage.getItem("auth_token");
    return !!token;
  } catch {
    return false;
  }
}

/**
 * Get stored user information
 */
export function getUserInfo() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return {
      id: localStorage.getItem("user_id"),
      tenantId: localStorage.getItem("tenant_id"),
      role: localStorage.getItem("user_role"),
    };
  } catch {
    return null;
  }
}

/**
 * Write the identity the app believes it has.
 *
 * The token is written separately — it is the credential, this is the label
 * on it. `tenant_name` is only written when it is known: the backend does not
 * report it, so an absent name must not overwrite a stored one with an empty
 * string. When it is *not* known the stored one is dropped rather than kept,
 * because a login as a different account must not leave the previous
 * account's tenant name behind.
 *
 * A tenant id is written as "" when the account has none: the backend answers
 * `null` for it, and the string "null" is not a tenant.
 */
export function writeStoredSession(user: SessionUser): void {
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem("user_id", user.id);
    localStorage.setItem("user_email", user.email);
    localStorage.setItem("user_role", user.role);
    localStorage.setItem("tenant_id", user.tenantId || "");
    if (user.tenantName === undefined) {
      localStorage.removeItem("tenant_name");
    } else {
      localStorage.setItem("tenant_name", user.tenantName);
    }
  } catch {
    // A browser that refuses storage is a browser without a session.
  }
}

/**
 * The keys that describe an account: the credential, and the identity it opens.
 */
const ACCOUNT_KEYS = [
  "auth_token",
  "user_id",
  "user_email",
  "user_role",
  "tenant_id",
  "tenant_name",
] as const;

/**
 * Forget the account, and keep the guest flag.
 *
 * A guest is not a signed-in user, and the rest of the app already says so:
 * the session identity layer reads "guest" as "no token"
 * (`guestMode = !isAuth && guestFlag === "true"`), and the request headers are
 * built from the token alone. A token left behind while the guest flag is set
 * therefore made the guest run as the previous account — and, once that token
 * had expired, made the next tenant-scoped call answer 401, which the shared
 * 401 policy answers by throwing the guest out to the sign-in screen.
 */
export function clearStoredAccount(): void {
  if (typeof window === "undefined") return;

  try {
    for (const key of ACCOUNT_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Nothing to clear.
  }
}

/**
 * Forget the session, completely.
 *
 * Every key the app writes, including the guest flag: a guest flag left behind
 * would put the next visitor into the guest scope of a tenant they never
 * chose.
 */
export function clearStoredSession(): void {
  if (typeof window === "undefined") return;

  clearStoredAccount();

  try {
    localStorage.removeItem("guest_mode");
  } catch {
    // Nothing to clear.
  }
}
