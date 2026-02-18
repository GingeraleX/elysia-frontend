"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import LandingPage from "@/app/pages/landing-page";
import { ThemeProvider } from "@/app/components/theme/theme-provider";
import { useAuth } from "@/app/components/contexts/auth-context";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { appUrl } from "@/app/i18n/paths";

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
  const { prefs } = useLocalization();
  const router = useRouter();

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
