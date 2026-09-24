"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { getSessionProbe } from "@/lib/api/get-session";
import {
  clearStoredAccount,
  clearStoredSession,
  writeStoredSession,
  type SessionUser,
} from "@/lib/auth";
import { documentLocale, localePath } from "@/lib/i18n/paths";
import { rememberSignOut, type SignOutKind } from "@/lib/session/signed-out";
import { decideRestoredSession } from "./auth/session-restoration";
import { decideGuestSession, type GuestSessionResponse } from "./auth/guest-session";
import { isSessionChange, readStoredSession } from "./auth/session-change";

/**
 * The identity the app believes the caller to be.
 *
 * A copy of the stored session, reconciled with the server on every load: the
 * account row is the authority, and `GET /auth/session` is what says which
 * account the token belongs to.
 */
type User = SessionUser;

/**
 * The identity the cache holds, as it stands.
 *
 * Used when the server could not be reached: the token may still be good, and
 * the workspace shows its own error rather than signing the user out.
 */
function storedUser(): User {
  return {
    id: localStorage.getItem("user_id") || "",
    email: localStorage.getItem("user_email") || "",
    role: localStorage.getItem("user_role") || "MEMBER",
    tenantId: localStorage.getItem("tenant_id") || "",
    tenantName: storedTenantName(),
  };
}

/**
 * The tenant name the cache holds.
 *
 * The backend does not report it — `GET /auth/session` describes the account,
 * not the tenant's display name — so the cached one is carried over rather
 * than lost when the identity is adopted.
 */
function storedTenantName(): string | undefined {
  return localStorage.getItem("tenant_name") ?? undefined;
}

interface LoginResponse {
  access_token?: string;
  user: User;
}

interface RegisterResponse {
  status?: string;
  message?: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isGuest: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    companyName?: string,
    inviteToken?: string,
  ) => Promise<{ pending: boolean; message: string }>;
  logout: () => void;
  continueAsGuest: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);

  // Restore the session, and check it with the server before the workspace
  // is shown. Restored again whenever another tab changes the credential: the
  // workspace can be open twice, and the tab that did not sign in would
  // otherwise go on naming a guest while its data moved to the account.
  useEffect(() => {
    let cancelled = false;
    // The probe whose answer is still wanted. Two tabs can change the session
    // while a question is in flight, and the answers arrive in whatever order
    // the server sends them: only the last question describes the session the
    // browser is holding now.
    let latest = 0;

    const restore = async () => {
      const run = ++latest;
      const session = readStoredSession();

      if (session !== "account") {
        setIsGuest(session === "guest");
        setUser(null);
        setIsLoading(false);
        return;
      }

      setIsGuest(false);

      // A token in storage is a claim, not a fact: it can be expired, revoked,
      // or belong to an account that is no longer approved. The cache used to
      // be trusted outright, and the workspace then refused every read inside
      // itself ("not authenticated") while looking signed in. The server is
      // asked now, before anything is shown.
      const decision = decideRestoredSession(await getSessionProbe());
      if (cancelled || run !== latest) return;

      if (decision.kind === "adopt") {
        // The server's identity wins over the cached one: the cache can hold
        // the id of a previous account, and that id is what the workspace
        // then reads tenant data with. Writing it back is what makes the two
        // ids in the log converge on one.
        const user: User = { ...decision.user, tenantName: storedTenantName() };
        writeStoredSession(user);
        setUser(user);
        setIsLoading(false);
        return;
      }

      if (decision.kind === "discard") {
        // Not a session. It is thrown away and the workspace renders its
        // sign-in screen — the invalid login is discarded and the user is
        // taken straight to login, with no logout click required.
        clearStoredSession();
        apiClient.clearAuthToken();
        setUser(null);
        setIsLoading(false);
        return;
      }

      // The server could not be reached: the token may still be good, so it
      // is kept and the workspace shows its own error instead.
      setUser(storedUser());
      setIsLoading(false);
    };

    void restore();

    // Only the two keys that decide who the caller is. A sign-in writes five
    // more beside them, and each would be another probe for the same answer.
    const onStorage = (event: StorageEvent) => {
      if (isSessionChange(event.key)) void restore();
    };
    window.addEventListener("storage", onStorage);

    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  /**
   * Take a session the server issued and make it the browser's.
   *
   * A sign-in and a guest session are the same thing to the browser: a
   * credential, the identity it opens, and the workspace it opens onto. Only
   * the server knows that one of them was asked for by a visitor who pressed
   * "as a guest".
   */
  const adoptSession = (response: LoginResponse) => {
    if (!response.access_token) return;
    localStorage.setItem("auth_token", response.access_token);
    // The backend answers `null` for an account that has no tenant yet;
    // the session speaks "" for it, so a tenant id is never the string
    // "null".
    const user: User = { ...response.user, tenantId: response.user.tenantId ?? "" };
    writeStoredSession(user);
    localStorage.removeItem("guest_mode");

    apiClient.setAuthToken(response.access_token);

    setUser(user);
    setIsGuest(false);

    // Soft redirect to chat page (no full reload).
    // The auth form lives inside the workspace document, so the address
    // only has to lose its ?page=login — the path itself, locale prefix
    // included, is already where the user needs to be.
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `${window.location.pathname}?page=chat`);
    }
  };

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const response = await apiClient.request<LoginResponse>("/auth/login", {
        method: "POST",
        body: { email, password },
      });

      adoptSession(response);
    } catch (error) {
      // Re-throw error so AuthModal can catch it
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (
    email: string,
    password: string,
    companyName?: string,
    inviteToken?: string,
  ): Promise<{ pending: boolean; message: string }> => {
    setIsLoading(true);
    try {
      const response = await apiClient.request<RegisterResponse>("/auth/register", {
        method: "POST",
        body: {
          email,
          password,
          company_name: companyName,
          ...(inviteToken ? { invite_token: inviteToken } : {}),
        },
      });

      // Public signups now land in PENDING and cannot authenticate until a
      // super-admin approves them. Auto-logging in here would turn a successful
      // signup into a 403 that reads as "registration failed".
      const pending = String(response?.status ?? "").toUpperCase() === "PENDING";
      if (pending) {
        return { pending: true, message: String(response?.message ?? "") };
      }

      // Allowlisted (OWNER) accounts are auto-approved and still walk straight in.
      await login(email, password);
      return { pending: false, message: String(response?.message ?? "") };
    } catch (error) {
      // Re-throw error so AuthModal can catch it
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    // What the sign-out was: an account signing out, or a guest leaving guest
    // mode. The landing page says so in its own words.
    const kind: SignOutKind = isGuest ? "guest" : "account";

    clearStoredSession();
    apiClient.clearAuthToken();
    // The landing page is a different document, so the confirmation that the
    // sign-out happened travels in the tab's own storage. The landing page's
    // address stays canonical: a `?signedOut=1` on the marketing page would be
    // copied, shared and indexed.
    rememberSignOut(kind);

    // The workspace is on its way out. The sign-in screen must not render in
    // between: the user clicked "Log out" and would watch the login form
    // appear and vanish again on the way to the landing page.
    setIsLoading(true);
    setUser(null);
    setIsGuest(false);

    // Back to the landing page. This one is a real navigation rather than the
    // history patch the other two use: the marketing page is now a different
    // document, not a view inside this one, and leaving the workspace mounted
    // under an address that no longer describes it would show a signed-out
    // user an authenticated app. Reloading also drops every store that was
    // filled with the previous account's data, which a patch cannot do.
    if (typeof window !== "undefined") {
      window.location.assign(localePath(documentLocale(), ""));
    }
  };

  const continueAsGuest = async () => {
    setIsLoading(true);
    try {
      // The deployment may back this button with a real account — the demo
      // account the showcase tenant's ERP configuration is bound to — so the
      // visitor lands in the founder's configuration instead of an empty one.
      // The browser only ever holds the token; the credential stays in the
      // backend, exactly as it does for a sign-in.
      //
      // A deployment with no demo account answers "not configured", and the
      // visitor keeps the token-less guest scope.
      const session = await apiClient
        .request<GuestSessionResponse>("/auth/guest-session", { method: "POST", body: {} })
        .catch(() => null);

      const decision = decideGuestSession(session);
      if (decision.kind === "account") {
        adoptSession({ access_token: decision.token, user: decision.user });
        return;
      }

      // A guest is not a signed-in account: the credential is dropped, so the
      // guest's requests carry no token and the server answers them in the
      // guest scope. The session identity layer already reads "guest" as "no
      // token", so a token left behind made the guest run as the previous
      // account — and an expired one made the next tenant-scoped call answer
      // 401, which the shared 401 policy answers by throwing the guest out to
      // the sign-in screen.
      clearStoredAccount();
      apiClient.clearAuthToken();

      localStorage.setItem("guest_mode", "true");
      setIsGuest(true);
      // The account is gone, so the identity the workspace carries is the
      // guest's, not the one that was signed in a moment ago.
      setUser(null);

      // Soft redirect to chat page (no full reload)
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `${window.location.pathname}?page=chat`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isGuest,
        login,
        register,
        logout,
        continueAsGuest,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
