"use client";

import { useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import LandingPage from "@/views/landing-page";
import { ThemeProvider } from "@/features/theme/theme-provider";
import { useAuth } from "@/contexts/auth-context";
import { useLocalization } from "@/contexts/localization-context";
import { ToastContext } from "@/contexts/toast-context";
import { appUrl } from "@/lib/i18n/paths";
import { takeSignOutNotice, type SignOutKind } from "@/lib/session/signed-out";

/**
 * The marketing page as its own document.
 *
 * It used to be the fallback branch of the root route, behind a one-second
 * loader and an auth check. Both were invisible to a visitor who arrives with a
 * session, and fatal to one who does not: what a crawler received was a spinner,
 * so every sentence below the fold existed only after JavaScript ran. Serving it
 * from its own route means the HTML carries the copy, the headings and the
 * links, and the animations are an enhancement on top rather than the content
 * itself.
 *
 * The auth check survives, but only as the client-side convenience it should
 * have been: someone already signed in who types the root address goes
 * straight into the workspace. A crawler sends no session, so it always
 * receives the page.
 */
export function LandingScreen() {
  const { user, isLoading, isGuest } = useAuth();
  const { prefs, t } = useLocalization();
  const { showSuccessToast } = useContext(ToastContext);
  const router = useRouter();

  // The sign-out happened one document ago, in the workspace. The landing page
  // is where the user lands, so it is where the confirmation belongs: without
  // it, arriving back here after "Log out" reads as "nothing happened" — the
  // same page with the same links, as if the click had missed.
  //
  // The notice is read once and cleared where it is found, so a reload of this
  // page does not repeat it. Only a notice that exists is stored, which is what
  // keeps a double-mounted effect (StrictMode) from overwriting the first read
  // with the empty second one.
  const [signOutNotice, setSignOutNotice] = useState<SignOutKind | null>(null);

  useEffect(() => {
    const notice = takeSignOutNotice();
    if (notice) setSignOutNotice(notice);
  }, []);

  // The toast goes out a beat after mount, and the beat is not cosmetic. The
  // Toaster subscribes itself to the toast store in its own mount effect, and it
  // is rendered after {children} in the root layout — so a dispatch from this
  // component's mount effect lands in a store nobody is listening to yet, and
  // the confirmation is never painted. ToastProvider defers its analysis toasts
  // the same way for the same reason.
  useEffect(() => {
    if (!signOutNotice) return;

    const timer = setTimeout(() => {
      showSuccessToast(signOutNotice === "guest" ? t("auth.guestEnded") : t("auth.signedOut"));
      setSignOutNotice(null);
    }, 0);

    return () => clearTimeout(timer);
  }, [signOutNotice, showSuccessToast, t]);

  useEffect(() => {
    if (isLoading) return;
    if (user || isGuest) {
      router.replace(appUrl(prefs.language, "chat"));
    }
  }, [isLoading, user, isGuest, prefs.language, router]);

  return (
    <div
      className="w-full h-screen overflow-y-auto"
      style={{
        // Disable Chrome's scroll anchoring on the actual scroll container.
        // Without this, the browser rewrites scrollTop when content above the
        // viewport resizes (fonts loading, WebGL mounting, etc), causing the
        // blob to snap to a different position even though the user stopped scrolling.
        overflowAnchor: "none",
      }}
    >
      <ThemeProvider>
        <LandingPage />
      </ThemeProvider>
    </div>
  );
}
