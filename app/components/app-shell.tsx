"use client";

import { useAuth } from "@/app/components/contexts/auth-context";
import { ShellLayout } from "@/app/components/layout/shell-layout";
import { UserProfile } from "@/app/components/auth/user-profile";
import React, { useContext, Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import nextDynamic from "next/dynamic";
import { RouterContext } from "./contexts/router-context";
import { ToastContext } from "./contexts/toast-context";
import ConfirmationModal from "./dialog/confirmation-modal";
import { CollectionProvider } from "./contexts/collection-context";
import { ConversationProvider } from "./contexts/conversation-context";
import { SocketProvider } from "./contexts/socket-context";
import { EvaluationProvider } from "./contexts/evaluation-context";
import { ProcessingProvider } from "./contexts/processing-context";
import { ThemeProvider } from "./theme/theme-provider";
import { useTheme } from "./theme/theme-context";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { RouterProvider } from "./contexts/router-context";
import SidebarComponent from "./navigation/sidebar-component";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { PageLoader } from "./loading/loading-spinner";
import { FullScreenLoader } from "./loading/full-screen-loader";
import { public_path } from "./host";
import { resolveBrandName } from "@/app/config/brand";

// ⚡ Dynamic imports - load only the page user needs
// Saves 80%+ on initial bundle size!
// Shows CompactLoader during page transitions
const ChatPage = nextDynamic(() => import("@/app/pages/chat-page"), {
  loading: () => <PageLoader />,
});
const DataPage = nextDynamic(() => import("@/app/pages/data-page"), {
  loading: () => <PageLoader />,
});
const CollectionPage = nextDynamic(() => import("@/app/pages/collection-page"), {
  loading: () => <PageLoader />,
});
const ImportDataPage = nextDynamic(() => import("@/app/pages/import-data-page"), {
  loading: () => <PageLoader />,
});
const SettingsPage = nextDynamic(() => import("@/app/pages/settings-page"), {
  loading: () => <PageLoader />,
});
/**
 * The three-tier User / Admin / Owner console.
 *
 * It used to be imported by nothing at all: `?page=settings` is the tenant
 * configuration page, so the super-admin controls had no address and no entry
 * point. `?page=admin` is that address now, and the sidebar offers it to ADMIN
 * and OWNER only. The page itself keeps its per-tier permission model — the
 * role gate below decides who lands here, the page decides what they see.
 */
const AdminSettingsPage = nextDynamic(() => import("@/app/components/settings/settings-page"), {
  loading: () => <PageLoader />,
});
const EvalPage = nextDynamic(() => import("@/app/pages/eval-page"), {
  loading: () => <PageLoader />,
});
const FeedbackPage = nextDynamic(() => import("@/app/pages/feedback-page"), {
  loading: () => <PageLoader />,
});
const ElysiaPage = nextDynamic(() => import("@/app/pages/elysia-page"), {
  loading: () => <PageLoader />,
});
const ThemePage = nextDynamic(() => import("@/app/pages/theme-page"), {
  loading: () => <PageLoader />,
});
const DisplayPage = nextDynamic(() => import("@/app/pages/display-page"), {
  loading: () => <PageLoader />,
});
const LoginPage = nextDynamic(() => import("@/app/pages/login-page"), {
  loading: () => <PageLoader />,
});
const FilesPage = nextDynamic(() => import("@/app/pages/files-page"), {
  loading: () => <PageLoader />,
});

/**
 * The workspace document.
 *
 * Split out of the root page together with the marketing page. The old single
 * route did three unrelated things — render the landing, render login, render
 * the app — and picked between them after auth resolved, which meant the HTML
 * for the public page was a spinner and the app had a URL that described none
 * of them. Here the shell only ever means one thing: the signed-in product.
 *
 * Views are still addressed with ?page= rather than real routes. That is a
 * deliberate limit of this pass: converting it is a separate change, and the
 * query param now rides on a path that says what it belongs to.
 */
export function AppShell() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <WorkspaceContent />
    </Suspense>
  );
}

/**
 * Logic:
 * - Authenticated or guest → the app
 * - Neither → the sign-in screen, because that is what "/app" means without a
 *   session. It used to fall back to the landing page, which worked only while
 *   both lived in the same route.
 */
function WorkspaceContent() {
  const { user, isLoading, isGuest } = useAuth();
  const searchParams = useSearchParams();
  const [isInitializing, setIsInitializing] = React.useState(true);

  // Initial loading - show generic loader before anything else
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitializing(false);
    }, 1000); // Show loader for at least 1 second

    return () => clearTimeout(timer);
  }, []);

  // Handle authentication-based redirects (must be at top level, not conditional)
  React.useEffect(() => {
    if (user || isGuest) {
      // Read the current URL param directly to avoid the race where
      // currentPage state hasn't been set yet from the first searchParams effect.
      const pageParam = searchParams.get("page");
      if (pageParam === "login" || pageParam === null) {
        // Authenticated user on login or bare URL → go to chat
        setCurrentLocation();
      }
      // All other valid pages (data, settings, etc.) are preserved on reload.
    }
  }, [user, isGuest, searchParams]);

  // Show initial generic loading screen
  if (isInitializing) {
    return <FullScreenLoader />;
  }

  // Show loading state while auth is checking
  if (isLoading) {
    return <FullScreenLoader />;
  }

  // User is authenticated or guest - show main app
  if (user || isGuest) {
    return (
      <AppProviders>
        <DesktopAccountEntry />
        <AuthenticatedApp />
      </AppProviders>
    );
  }

  // No session: this document is the sign-in screen
  return (
    <div className="w-full h-screen overflow-y-auto">
      <RouterProvider>
        <ThemeProvider>
          <LoginPage />
        </ThemeProvider>
      </RouterProvider>
    </div>
  );
}

/**
 * The floating avatar bubble, for desktop only.
 *
 * It is the sole account entry point in the default layout. Enviria already
 * carries a full profile row in the sidebar footer, so the bubble just
 * duplicated it over the page header — it comes back only when that sidebar is
 * collapsed off-canvas, where the footer row is out of reach. Mobile never uses
 * it either: MobileHeader renders the inline avatar instead.
 */
function DesktopAccountEntry() {
  const { theme } = useTheme();
  const { state } = useSidebar();

  if (theme.layout.layoutPreset === "enviria" && state === "expanded") {
    return null;
  }

  return (
    <div className="hidden lg:block">
      <UserProfile />
    </div>
  );
}

/**
 * Re-points the address bar at the chat view without changing the document.
 *
 * The path has to be spelled out: replaceState with a bare "?page=chat" would
 * be resolved against the current URL and is easy to get wrong, and "/…" is no
 * longer correct now that the workspace is not at the root.
 */
function setCurrentLocation() {
  window.history.replaceState(null, "", `${window.location.pathname}?page=chat`);
}

/**
 * Heavy providers - only loaded after authentication
 * Reduces initial auth page load from 135MB to ~20MB
 */
function AppProviders({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  return (
    <CollectionProvider>
      <ConversationProvider>
        <SocketProvider>
          <EvaluationProvider>
            <ProcessingProvider>
              <ThemeProvider userId={user?.id}>
                <ThemedSidebarProvider>
                  <RouterProvider>{children}</RouterProvider>
                </ThemedSidebarProvider>
              </ThemeProvider>
            </ProcessingProvider>
          </EvaluationProvider>
        </SocketProvider>
      </ConversationProvider>
    </CollectionProvider>
  );
}

/** Reads sidebar collapsed default from active theme before mounting SidebarProvider */
function ThemedSidebarProvider({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <SidebarProvider defaultOpen={!theme.layout.sidebarCollapsedByDefault}>
      {children}
    </SidebarProvider>
  );
}

/**
 * Mobile-only top bar with hamburger trigger.
 * Hidden on lg+ (desktop already shows the persistent sidebar).
 * h-14 = 56px — exactly fits the avatar button (top-0 + h-9 = 36px centred in 56px).
 */
function MobileHeader() {
  const { theme } = useTheme();
  const wl = theme.whiteLabel;
  return (
    <header className="lg:hidden flex items-center justify-between px-3 h-14 shrink-0 border-b border-border bg-background/90 backdrop-blur-sm z-30 relative">
      {/* Left: hamburger */}
      <SidebarTrigger className="h-9 w-9 text-primary shrink-0" />

      {/* Centre: logo + name */}
      <div className="flex items-center gap-2 absolute left-1/2 -translate-x-1/2">
        {/* Tenant-supplied brand logo (dynamic remote/data URL) — cannot use next/image */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={wl.logoUrl || `${public_path}logo.svg`}
          alt={resolveBrandName(wl)}
          className="w-5 h-5"
        />
        <span className="text-sm font-bold text-primary">{resolveBrandName(wl)}</span>
      </div>

      {/* Right: profile avatar — inline (not fixed) so it sits inside this bar */}
      <UserProfile inline />
    </header>
  );
}

/**
 * Main authenticated app content
 */
function AuthenticatedApp() {
  const { currentPage, changePage } = useContext(RouterContext);
  const { isConfirmModalOpen } = useContext(ToastContext);
  const { user } = useAuth();

  /* The console holds tenant-wide and infrastructure controls, so the workspace
     refuses to mount it for anyone who is not ADMIN or OWNER. The backend
     refuses again per route; this gate is what keeps a typed URL from landing a
     guest on a page that can only talk to endpoints they cannot use. */
  const canAdmin = user?.role === "ADMIN" || user?.role === "OWNER";
  const mustLeaveAdmin = currentPage === "admin" && !canAdmin;

  useEffect(() => {
    if (mustLeaveAdmin) changePage("chat", {}, true);
  }, [mustLeaveAdmin, changePage]);

  return (
    <ShellLayout>
      <div className="flex w-full h-full">
        {/* Sidebar Navigation — Sheet/drawer on mobile, permanent on desktop */}
        <SidebarComponent />

        {/* Desktop: floating re-open button — only visible when sidebar is fully collapsed (offcanvas) */}
        <SidebarTrigger className="hidden peer-data-[state=collapsed]:flex fixed top-3 left-3 z-50 h-8 w-8 items-center justify-center rounded-md border border-border bg-transparent text-muted-foreground shadow-md hover:bg-accent hover:text-black transition-colors" />

        {/* Content column — mobile header + scrollable page area */}
        <div className="flex flex-col flex-1 min-w-0 min-h-0 overflow-x-hidden">
          <MobileHeader />

          {/* Main Content Area — padding comes from --page-pad (globals.css) so
              the density presets and full-bleed children agree on one value. */}
          <main className="flex-1 overflow-y-auto p-[var(--page-pad)]">
            {isConfirmModalOpen && <ConfirmationModal />}
            {currentPage === "chat" && <ChatPage />}
            {currentPage === "data" && <DataPage />}
            {currentPage === "collection" && <CollectionPage />}
            {currentPage === "import" && <ImportDataPage />}
            {currentPage === "settings" && <SettingsPage />}
            {currentPage === "admin" && canAdmin && <AdminSettingsPage />}
            {currentPage === "eval" && <EvalPage />}
            {currentPage === "feedback" && <FeedbackPage />}
            {currentPage === "elysia" && <ElysiaPage />}
            {currentPage === "theme" && <ThemePage />}
            {currentPage === "display" && <DisplayPage />}
            {currentPage === "login" && <LoginPage />}
            {currentPage === "files" && <FilesPage />}
          </main>
        </div>
      </div>
    </ShellLayout>
  );
}
