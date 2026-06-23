"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ToastContext } from "./toast-context";
import { useAuth } from "./auth-context";
import { resolveWorkspacePage } from "./router/page-resolution";

export const RouterContext = createContext<{
  currentPage: string;
  changePage: (
    page: string,
    params?: Record<string, unknown>,
    replace?: boolean,
    guarded?: boolean,
    onConfirm?: () => void,
  ) => void;
}>({
  currentPage: "chat",
  changePage: () => {},
});

export const RouterProvider = ({ children }: { children: React.ReactNode }) => {
  const [currentPage, setCurrentPage] = useState<string>("chat");

  const { showConfirmModal } = useContext(ToastContext);
  // The session decides whether the sign-in address is a destination (a guest
  // upgrading) or a leftover to fold into chat (an account). AuthProvider sits
  // above every RouterProvider, in the root layout.
  const { user } = useAuth();

  const searchParams = useSearchParams();

  // The page address is written here and nowhere else. It is a callback
  // because consumers list it as an effect dependency: a new function on every
  // render re-ran those effects on every router render.
  const changePageFunction = useCallback(
    (page: string, params: Record<string, unknown> = {}, replace: boolean = false) => {
      let finalParams: Record<string, unknown>;

      if (replace) {
        finalParams = { page, ...params };
      } else {
        const currentParams: Record<string, unknown> = {};
        searchParams.forEach((value, key) => {
          currentParams[key] = value;
        });
        finalParams = { ...currentParams, page, ...params };
      }

      /* Stay on the document you are already in. This used to spell out "/",
         which was the app's address when one route served everything; the
         workspace now lives at "/app" (or "/it/app"), and writing "/" here would
         put ?page=settings onto the marketing page's URL. */
      const url = `${window.location.pathname}?${new URLSearchParams(
        Object.fromEntries(Object.entries(finalParams).map(([k, v]) => [k, String(v)])),
      ).toString()}`;

      if (replace) {
        window.history.replaceState(null, "", url);
      } else {
        window.history.pushState(null, "", url);
      }
      //showSuccessToast("Page changed to " + url);
    },
    [searchParams],
  );

  const changePage = useCallback(
    (
      page: string,
      params: Record<string, unknown> = {},
      replace: boolean = false,
      guarded: boolean = false,
      onConfirm?: () => void,
    ) => {
      if (guarded) {
        showConfirmModal(
          "Unsaved Changes",
          "You have unsaved changes. Are you sure you want to leave this page? You will lose your changes.",
          () => {
            onConfirm?.();
            changePageFunction(page, params, replace);
          },
        );
        return;
      }
      changePageFunction(page, params, replace);
    },
    [showConfirmModal, changePageFunction],
  );

  useEffect(() => {
    // The live address, not the router's copy of it. login() and
    // continueAsGuest() write ?page=chat with history.replaceState, and Next
    // syncs useSearchParams a tick later — reading the hook here is what
    // painted the sign-in card inside the workspace (over the chat blob) for
    // that tick, for an account and a guest alike. searchParams stays the
    // dependency that re-runs this effect on every navigation; the value is
    // read from the address that has already moved on.
    const liveParams = new URLSearchParams(window.location.search);
    const pageParam = liveParams.get("page");

    // If no page parameter exists, open the workspace on chat.
    // It used to fall back to "landing", because this provider also served the
    // root route. The landing is its own document now, so a bare "/app" means
    // "the workspace, no view asked for" and has exactly one sensible default.
    if (!pageParam) {
      setCurrentPage("chat");
      return;
    }

    // Legacy addresses fold into the Settings hub. `admin` was the standalone
    // console and `theme` the standalone theme editor; both are subpages of
    // Settings now. `eval` and `feedback` were the standalone evaluation pages;
    // evaluation is the admin tier's section of Settings now. Rewrite the URL so
    // an old link or bookmark still lands, and so the address bar always shows
    // the canonical ?page=settings&section=.
    if (
      pageParam === "admin" ||
      pageParam === "theme" ||
      pageParam === "eval" ||
      pageParam === "feedback"
    ) {
      const rest: Record<string, unknown> = {};
      liveParams.forEach((value, key) => {
        if (key !== "page" && key !== "section") rest[key] = value;
      });
      const params: Record<string, unknown> = { page: "settings", ...rest };
      if (pageParam === "theme") params.section = "theme";
      if (pageParam === "eval" || pageParam === "feedback") params.section = "evaluation";
      const url = `${window.location.pathname}?${new URLSearchParams(
        Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
      ).toString()}`;
      window.history.replaceState(null, "", url);
      setCurrentPage("settings");
      return;
    }

    // Resolve the address against the session: an unknown view falls back to
    // chat, and the sign-in view folds into chat for an account while a guest
    // keeps it (the quota dialog sends them there to upgrade). This is what
    // covers a genuine ?page=login under an account — a bookmark, or the 401
    // handler's redirect — where the live address really does say login.
    const resolvedPage = resolveWorkspacePage(pageParam, user !== null);

    // Rewrite the address whenever it disagrees with the page the session can
    // show, so the URL always describes the view that is actually rendered.
    if (pageParam !== resolvedPage) {
      const currentParams: Record<string, unknown> = {};
      liveParams.forEach((value, key) => {
        if (key !== "page") {
          currentParams[key] = value;
        }
      });

      const url = `${window.location.pathname}?${new URLSearchParams(
        Object.fromEntries(
          Object.entries({ page: resolvedPage, ...currentParams }).map(([k, v]) => [k, String(v)]),
        ),
      ).toString()}`;
      window.history.replaceState(null, "", url);
    }

    setCurrentPage(resolvedPage);
  }, [searchParams, user]);

  const value = useMemo(() => ({ currentPage, changePage }), [currentPage, changePage]);

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
};
