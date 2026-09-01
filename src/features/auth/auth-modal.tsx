"use client";

import React, { useContext } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/auth-context";
import { ToastContext } from "@/contexts/toast-context";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { TextField } from "../../components/ui/field";
import { useState } from "react";
import { useLocalization } from "@/contexts/localization-context";
import { useTheme } from "@/features/theme/theme-context";
import { useGlobeSettingsBridge } from "@/features/theme/hooks/use-globe-settings-bridge";
import { publicPath } from "@/components/host";
import { resolveBrandName } from "@/domain/config/brand";

const BlobPreviewCanvas = dynamic(() => import("@/features/threejs/blob-preview-canvas"), {
  ssr: false,
  loading: () => null,
});

/**
 * Unified Auth Modal
 * Handles login, registration, and guest mode - all in one place
 * Uses ToastContext for error display
 * CSS fade-in animations for smooth transitions
 */
export function AuthModal() {
  const { login, register, continueAsGuest, isLoading } = useAuth();
  const { showErrorToast, showSuccessToast } = useContext(ToastContext);
  const { t } = useLocalization();
  const { theme } = useTheme();
  const { settings: blobSettings } = useGlobeSettingsBridge();
  /* An invite link carries its token in the query string. Read once: the
     registration joins the inviter's tenant instead of founding a new one,
     so the company field is hidden and the pending notice names the
     workspace admin as the approver. */
  const [inviteToken] = useState(() =>
    typeof window === "undefined"
      ? ""
      : (new URLSearchParams(window.location.search).get("invite") ?? "").trim(),
  );
  const [activeTab, setActiveTab] = useState<"login" | "register">(
    inviteToken ? "register" : "login",
  );
  /* Set when a registration lands in PENDING. Replaces the form with an
     explanation instead of pretending the signup failed (the auto-login that
     used to run here now returns 403 until an OWNER approves the account). */
  const [pendingNotice, setPendingNotice] = useState<{ email: string; invited: boolean } | null>(
    null,
  );
  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [registerData, setRegisterData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    companyName: "",
  });

  /* The tenant's own identity, same convention as the sidebar, the mobile
     header and the landing page. This is the page a client's customers see
     first, so a leftover product name here is the loudest possible tell that the
     white-label is cosmetic. */
  const wl = theme.whiteLabel;
  const brandName = resolveBrandName(wl);
  const logoUrl = wl?.logoUrl || `${publicPath}logo.svg`;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      await login(loginData.email, loginData.password);
      // Clear form on successful login
      setLoginData({ email: "", password: "" });
    } catch (err) {
      // Extract error message from ApiError or Error object
      const errorMessage = err instanceof Error ? err.message : String(err);
      // 403 = the account exists but the approval gate is closed. Not a failed
      // login, so it gets its own title, and the wording comes from the locale
      // files rather than the server: the API client maps Accept-Language to
      // it/en only, so a French or German session would read English here.
      if ((err as { status?: number })?.status === 403) {
        const code = String(
          (err as { data?: { status?: string } })?.data?.status ?? "",
        ).toUpperCase();
        const rejected = code === "REJECTED";
        showErrorToast(
          t(rejected ? "auth.accountRejectedTitle" : "auth.accountInactiveTitle"),
          t(rejected ? "auth.accountRejectedBody" : "auth.pendingApprovalBody"),
        );
        return;
      }
      showErrorToast(t("auth.loginFailed"), errorMessage);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (registerData.password !== registerData.confirmPassword) {
      showErrorToast(t("auth.validationError"), t("auth.passwordsNoMatch"));
      return;
    }

    try {
      const result = await register(
        registerData.email,
        registerData.password,
        registerData.companyName,
        inviteToken || undefined,
      );
      // Clear form on successful registration
      setRegisterData({ email: "", password: "", confirmPassword: "", companyName: "" });
      if (result.pending) {
        // Stay on the page and explain: the account exists, it just needs an
        // approver. The panel is the lasting explanation; the toast is the
        // answer to the click, because a form that simply stops is a form that
        // looks broken.
        setPendingNotice({ email: registerData.email, invited: Boolean(inviteToken) });
        showSuccessToast(
          t("auth.registrationReceived"),
          t(inviteToken ? "auth.pendingInviteBody" : "auth.pendingApprovalBody"),
        );
      }
    } catch (err) {
      // Extract error message from ApiError or Error object
      const errorMessage = err instanceof Error ? err.message : String(err);
      showErrorToast(t("auth.registrationFailed"), errorMessage);
    }
  };

  const handleGuest = async () => {
    try {
      await continueAsGuest();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      showErrorToast(t("auth.loginFailed"), errorMessage);
    }
  };

  return (
    <div className="relative min-h-screen bg-background flex items-center justify-center px-4 fade-in text-primary">
      {/* Blob background — controlled by theme.components.showBlobOnLogin */}
      {theme.components.showBlobOnLogin && (
        <div className="absolute inset-0 z-0 opacity-25 pointer-events-none">
          <BlobPreviewCanvas settings={blobSettings} className="w-full h-full" />
        </div>
      )}
      <motion.div
        className="relative z-10 w-full max-w-sm md:max-w-md lg:max-w-lg"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeInOut" }}
      >
        <Card className="w-full bg-foreground border-border">
          <CardHeader className="text-center">
            {/* Brand lockup — the same construction as the sidebar's and the
                landing page's: gradient plate, dark inset, logo on top. The
                inset is load-bearing, not decoration: a tenant logo arrives in
                whatever colours their designer chose, and a pale one dropped
                straight onto the bright gradient would vanish. */}
            <div className="flex items-center justify-center mb-4">
              <div className="relative grid h-10 w-10 place-items-center">
                <div
                  aria-hidden
                  className="absolute inset-0 rounded-xl opacity-80"
                  style={{ background: "var(--grad-enviria)" }}
                />
                <div className="absolute inset-[2px] rounded-[10px] bg-background_alt/90" />
                {/* Tenant-supplied brand logo (dynamic remote/data URL) — cannot use next/image */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logoUrl} alt={brandName} className="relative h-5 w-5 object-contain" />
              </div>
            </div>
            <CardTitle className="text-2xl font-bold text-primary">{brandName}</CardTitle>
            {/* wl.loginTagline is editable in ThemePage and ships set in all five
                presets, described there as "Hero subtitle on the login page" —
                and nothing on this page ever read it, so the control did nothing.
                Only over the sign-in view, and only when a tenant actually wrote
                one: the register tab's line is localised product copy, and the
                default case must keep resolving through t() for every locale. */}
            <CardDescription className="text-secondary">
              {(activeTab === "login" && wl?.loginTagline) ||
                (activeTab === "login" ? t("auth.signInToAccount") : t("auth.createYourAccount"))}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            {pendingNotice ? (
              /* Unapproved signup branch — the mirror of the approval gate in
                 POST /auth/register. */
              <div className="space-y-4">
                <div className="rounded-lg border border-border bg-background_alt p-4 space-y-2">
                  <p className="text-sm font-semibold text-primary">
                    {t("auth.pendingApprovalHeading")}
                  </p>
                  <p className="text-sm text-secondary">
                    {t(
                      pendingNotice.invited ? "auth.pendingInviteBody" : "auth.pendingApprovalBody",
                    )}
                  </p>
                  <p className="text-xs text-secondary opacity-75 break-all">
                    {pendingNotice.email}
                  </p>
                </div>
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    onClick={() => {
                      setPendingNotice(null);
                      setActiveTab("login");
                    }}
                    className="w-full bg-accent hover:bg-highlight text-background"
                  >
                    {t("auth.backToSignIn")}
                  </Button>
                </motion.div>
              </div>
            ) : (
              <>
                {/* Tab Selector */}
                <div className="grid grid-cols-2 gap-1 bg-background_alt rounded-lg p-1 border border-border">
                  <motion.button
                    onClick={() => setActiveTab("login")}
                    className={`py-2 px-4 rounded-md font-medium transition-colors ${activeTab === "login" ? "text-primary bg-accent/20" : "text-secondary hover:text-primary"}`}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    layout
                  >
                    {t("auth.signIn")}
                  </motion.button>
                  <motion.button
                    onClick={() => setActiveTab("register")}
                    className={`py-2 px-4 rounded-md font-medium transition-colors ${activeTab === "register" ? "text-primary bg-accent/20" : "text-secondary hover:text-primary"}`}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    layout
                  >
                    {t("auth.signUp")}
                  </motion.button>
                </div>

                <AnimatePresence mode="wait">
                  {activeTab === "login" ? (
                    <motion.form
                      key="login"
                      onSubmit={handleLogin}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ duration: 0.3 }}
                      className="space-y-4"
                    >
                      <TextField
                        id="login-email"
                        type="email"
                        label={t("auth.email")}
                        placeholder={t("auth.emailPlaceholder")}
                        value={loginData.email}
                        onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                        disabled={isLoading}
                        className="bg-background_alt border-border text-primary placeholder:text-secondary"
                        required
                      />
                      <TextField
                        id="login-password"
                        type="password"
                        label={t("auth.password")}
                        placeholder="••••••••"
                        value={loginData.password}
                        onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                        disabled={isLoading}
                        className="bg-background_alt border-border text-primary placeholder:text-secondary"
                        required
                      />
                      <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                        <Button
                          type="submit"
                          disabled={isLoading}
                          className="w-full bg-accent hover:bg-highlight text-background mt-6"
                        >
                          {isLoading ? t("auth.signingIn") : t("auth.signIn")}
                        </Button>
                      </motion.div>
                    </motion.form>
                  ) : (
                    <motion.form
                      key="register"
                      onSubmit={handleRegister}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.3 }}
                      className="space-y-4"
                    >
                      {inviteToken && (
                        <div className="rounded-lg border border-border bg-background_alt p-3">
                          <p className="text-xs text-secondary">{t("auth.invitedNotice")}</p>
                        </div>
                      )}
                      <TextField
                        id="register-email"
                        type="email"
                        label={t("auth.email")}
                        placeholder={t("auth.emailPlaceholder")}
                        value={registerData.email}
                        onChange={(e) =>
                          setRegisterData({ ...registerData, email: e.target.value })
                        }
                        disabled={isLoading}
                        className="bg-background_alt border-border text-primary placeholder:text-secondary"
                        required
                      />
                      {/* An invited account joins an existing workspace — there
                          is no company to name. */}
                      {!inviteToken && (
                        <TextField
                          id="company"
                          type="text"
                          label={t("auth.companyName")}
                          placeholder={t("auth.companyPlaceholder")}
                          value={registerData.companyName}
                          onChange={(e) =>
                            setRegisterData({ ...registerData, companyName: e.target.value })
                          }
                          disabled={isLoading}
                          className="bg-background_alt border-border text-primary placeholder:text-secondary"
                        />
                      )}
                      <TextField
                        id="register-password"
                        type="password"
                        label={t("auth.password")}
                        placeholder="••••••••"
                        value={registerData.password}
                        onChange={(e) =>
                          setRegisterData({ ...registerData, password: e.target.value })
                        }
                        disabled={isLoading}
                        className="bg-background_alt border-border text-primary placeholder:text-secondary"
                        required
                      />
                      <TextField
                        id="confirm-password"
                        type="password"
                        label={t("auth.confirmPassword")}
                        placeholder="••••••••"
                        value={registerData.confirmPassword}
                        onChange={(e) =>
                          setRegisterData({ ...registerData, confirmPassword: e.target.value })
                        }
                        disabled={isLoading}
                        className="bg-background_alt border-border text-primary placeholder:text-secondary"
                        required
                      />
                      <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                        <Button
                          type="submit"
                          disabled={isLoading}
                          className="w-full bg-accent hover:bg-highlight text-background mt-6"
                        >
                          {isLoading ? t("auth.creatingAccount") : t("auth.createAccount")}
                        </Button>
                      </motion.div>
                    </motion.form>
                  )}
                </AnimatePresence>

                {/* Guest */}
                <motion.div
                  className="mt-6 pt-6 border-t border-border"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.2 }}
                >
                  <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                    <Button
                      variant="ghost"
                      onClick={() => void handleGuest()}
                      disabled={isLoading}
                      className="w-full text-secondary hover:text-primary hover:bg-foreground_alt"
                    >
                      {t("auth.continueAsGuest")}
                    </Button>
                  </motion.div>
                  <p className="text-xs text-secondary text-center mt-3 opacity-75">
                    {t("auth.guestLimitedFeatures")}
                  </p>
                </motion.div>
              </>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
