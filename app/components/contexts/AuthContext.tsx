"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { documentLocale, localePath } from "@/app/i18n/paths";

interface User {
  id: string;
  email: string;
  role: string;
  tenantId: string;
  tenantName?: string;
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
  register: (email: string, password: string, companyName?: string) => Promise<{ pending: boolean; message: string }>;
  logout: () => void;
  continueAsGuest: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);

  // Check if user is already logged in
  useEffect(() => {
    const token = localStorage.getItem("auth_token");
    const guestMode = localStorage.getItem("guest_mode");

    if (guestMode === "true") {
      setIsGuest(true);
      setIsLoading(false);
    } else if (token) {
      // User is logged in
      const userData = {
        id: localStorage.getItem("user_id") || "",
        email: localStorage.getItem("user_email") || "",
        role: localStorage.getItem("user_role") || "MEMBER",
        tenantId: localStorage.getItem("tenant_id") || "",
        tenantName: localStorage.getItem("tenant_name") ?? undefined,
      };
      setUser(userData);
      setIsLoading(false);
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const response = await apiClient.request<LoginResponse>("/auth/login", {
        method: "POST",
        body: { email, password },
      });

      if (response.access_token) {
        localStorage.setItem("auth_token", response.access_token);
        localStorage.setItem("user_id", response.user.id);
        localStorage.setItem("user_email", response.user.email);
        localStorage.setItem("user_role", response.user.role);
        localStorage.setItem("tenant_id", response.user.tenantId);
        localStorage.setItem("tenant_name", response.user.tenantName || "");
        localStorage.removeItem("guest_mode");

        apiClient.setAuthToken(response.access_token);

        setUser(response.user);
        setIsGuest(false);

        // Soft redirect to chat page (no full reload).
        // The auth form lives inside the workspace document, so the address
        // only has to lose its ?page=login — the path itself, locale prefix
        // included, is already where the user needs to be.
        if (typeof window !== "undefined") {
          window.history.replaceState(
            null,
            "",
            `${window.location.pathname}?page=chat`
          );
        }
      }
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
    companyName?: string
  ): Promise<{ pending: boolean; message: string }> => {
    setIsLoading(true);
    try {
      const response = await apiClient.request<RegisterResponse>("/auth/register", {
        method: "POST",
        body: { email, password, company_name: companyName },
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
    localStorage.removeItem("auth_token");
    localStorage.removeItem("user_id");
    localStorage.removeItem("user_email");
    localStorage.removeItem("user_role");
    localStorage.removeItem("tenant_id");
    localStorage.removeItem("tenant_name");
    localStorage.removeItem("guest_mode");
    apiClient.clearAuthToken();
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

  const continueAsGuest = () => {
    localStorage.setItem("guest_mode", "true");
    setIsGuest(true);
    
    // Soft redirect to chat page (no full reload)
    if (typeof window !== "undefined") {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}?page=chat`
      );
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

