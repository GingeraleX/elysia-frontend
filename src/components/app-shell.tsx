"use client";

import { useAuth } from "@/contexts/auth-context";
import { useLocalization } from "@/contexts/localization-context";
import { ShellLayout } from "@/components/layout/shell-layout";
import { UserProfile } from "@/features/auth/user-profile";
import React, { useContext, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import nextDynamic from "next/dynamic";
import { RouterContext } from "../contexts/router-context";
import { ToastContext } from "../contexts/toast-context";
import ConfirmationModal from "./dialog/confirmation-modal";
import { CollectionProvider } from "../contexts/collection-context";
import { ConversationProvider } from "../contexts/conversation-context";
import { SocketProvider } from "../contexts/socket-context";
import { ProcessingProvider } from "../contexts/processing-context";
import { ThemeProvider } from "../features/theme/theme-provider";
import { useTheme } from "../features/theme/theme-context";
import { SidebarProvider } from "./ui/sidebar";
import { RouterProvider } from "../contexts/router-context";
import SidebarComponent from "./navigation/sidebar-component";
import { SidebarTrigger } from "./ui/sidebar";
import { LoadingIndicator } from "./loading/loading-indicator";
import { publicPath } from "./host";
import { resolveBrandName } from "@/domain/config/brand";

// Shows the shared loading indicator during page transitions
const ChatPage = nextDynamic(() => import("@/views/chat-page"), {
  loading: () => <LoadingIndicator layout="pane" />,
});
const DataPage = nextDynamic(() => import("@/views/data-page"), {
  loading: () => <LoadingIndicator layout="pane" />,
});
const CollectionPage = nextDynamic(() => import("@/views/collection-page"), {
  loading: () => <LoadingIndicator layout="pane" />,
});
const ImportDataPage = nextDynamic(() => import("@/views/import-data-page"), {
  loading: () => <LoadingIndicator layout="pane" />,
});
/**
 * The Settings hub: one page addressed by `&section=<id>`, holding the user,
 * admin and owner subpages. It replaces both the standalone Configuration page
 * and the separate admin console — the Configuration editor is now the owner
 * tier's "configuration" section, and the theme editor is split into the user's
 * appearance and the admin's branding, all mounted by the hub.
 */
const SettingsHub = nextDynamic(() => import("@/features/settings/settings-hub"), {
  loading: () => <LoadingIndicator layout="pane" />,
});
const ElysiaPage = nextDynamic(() => import("@/views/elysia-page"), {
  loading: () => <LoadingIndicator layout="pane" />,
});
const DisplayPage = nextDynamic(() => import("@/views/display-page"), {
  loading: () => <LoadingIndicator layout="pane" />,
});
const LoginPage = nextDynamic(() => import("@/views/login-page"), {
  loading: () => <LoadingIndicator layout="pane" />,
});
const FilesPage = nextDynamic(() => import("@/views/files-page"), {
  loading: () => <LoadingIndicator layout="pane" />,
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
    <Suspense fallback={<LoadingIndicator layout="screen" />}>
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

  // A bare workspace address means chat; write it so the address bar describes
  // the view. The sign-in address is the router's to fold: it resolves
  // ?page=login to chat for an account and keeps it for a guest, who reaches it
  // from the quota dialog — bouncing guests here used to undo that sign-in.
  React.useEffect(() => {
    if ((user || isGuest) && searchParams.get("page") === null) {
      setCurrentLocation();
    }
  }, [user, isGuest, searchParams]);

  // Show initial generic loading screen
  if (isInitializing) {
    return <LoadingIndicator layout="screen" />;
  }

  // Show loading state while auth is checking
  if (isLoading) {
    return <LoadingIndicator layout="screen" />;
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
 * It is the sole account entry point in the default layout, whose sidebar has
 * no profile row of its own. Enviria carries the account in its sidebar
 * footer, and as a drawer that footer is simply behind the panel: the reader
 * opens the panel and the account is there. The bubble used to come back
 * while that panel was closed, which put a second, floating copy of the
 * account on a page that had already said where the account lived — and a
 * door the reader never asked for. Mobile never uses the bubble either:
 * MobileHeader renders the inline avatar instead.
 */
function DesktopAccountEntry() {
  const { theme } = useTheme();

  if (theme.layout.layoutPreset === "enviria") {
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
    // RouterProvider must sit above ConversationProvider: the conversation
    // provider reads changePage from RouterContext to write ?conversation= when
    // a conversation is selected. Below RouterProvider it got the context's
    // no-op default, so the address never changed and the selection effect kept
    // snapping back to the newest (still-streaming) conversation.
    <RouterProvider>
      <CollectionProvider>
        <ConversationProvider>
          <SocketProvider>
            <ProcessingProvider>
              <ThemeProvider userId={user?.id}>
                <ThemedSidebarProvider>{children}</ThemedSidebarProvider>
              </ThemeProvider>
            </ProcessingProvider>
          </SocketProvider>
        </ConversationProvider>
      </CollectionProvider>
    </RouterProvider>
  );
}

/**
 * Reads the sidebar's collapsed default from the active theme, and decides
 * whether it may collapse at all.
 *
 * The Enviria sidebar slides out of the way and its own handle is the door.
 * The classic one is fixed: its panel has no handle, so a shortcut that moved
 * it would leave the reader with no way to bring it back. The state is
 * therefore controlled here rather than left to a trigger the classic layout
 * does not have.
 */
function ThemedSidebarProvider({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  const isEnviria = theme.layout.layoutPreset === "enviria";
  return (
    <SidebarProvider
      open={isEnviria ? undefined : true}
      onOpenChange={isEnviria ? undefined : () => {}}
      defaultOpen={!theme.layout.sidebarCollapsedByDefault}
    >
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
  const { t } = useLocalization();
  const wl = theme.whiteLabel;
  return (
    <header className="lg:hidden flex items-center justify-between px-3 h-14 shrink-0 border-b border-border bg-background/90 backdrop-blur-sm z-30 relative">
      {/* Left: hamburger */}
      <SidebarTrigger label={t("nav.toggleSidebar")} className="h-9 w-9 text-primary shrink-0" />

      {/* Centre: logo + name */}
      <div className="flex items-center gap-2 absolute left-1/2 -translate-x-1/2">
        {/* Tenant-supplied brand logo (dynamic remote/data URL) — cannot use next/image */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={wl.logoUrl || `${publicPath}logo.svg`}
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
  const { currentPage } = useContext(RouterContext);
  const { isConfirmModalOpen } = useContext(ToastContext);

  return (
    <ShellLayout>
      <div className="flex w-full h-full">
        {/* Sidebar Navigation — Sheet/drawer on mobile, permanent on desktop */}
        <SidebarComponent />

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
            {currentPage === "settings" && <SettingsHub />}
            {currentPage === "elysia" && <ElysiaPage />}
            {currentPage === "display" && <DisplayPage />}
            {/* Guests only — the router folds ?page=login into chat for an
                account, so the sign-in card never paints inside the workspace
                for one. A guest reaches it from the quota dialog to upgrade. */}
            {currentPage === "login" && <LoginPage />}
            {currentPage === "files" && <FilesPage />}
          </main>
        </div>
      </div>
    </ShellLayout>
  );
}
