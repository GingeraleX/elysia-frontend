"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ToastContext } from "./toast-context";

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

  const searchParams = useSearchParams();

  const changePage = (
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
    } else {
      changePageFunction(page, params, replace);
    }
  };

  const changePageFunction = (
    page: string,
    params: Record<string, unknown> = {},
    replace: boolean = false,
  ) => {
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
  };

  useEffect(() => {
    // Get page from URL parameter
    const pageParam = searchParams.get("page");

    // If no page parameter exists, open the workspace on chat.
    // It used to fall back to "landing", because this provider also served the
    // root route. The landing is its own document now, so a bare "/app" means
    // "the workspace, no view asked for" and has exactly one sensible default.
    if (!pageParam) {
      setCurrentPage("chat");
      return;
    }

    // Validate page parameter against known pages
    const validPages = [
      "chat",
      "data",
      "collection",
      "import",
      "settings",
      /* The User/Admin/Owner console. Its own component had no route at all, so
         the super-admin screens were unreachable however the URL was spelled.
         The role gate lives in app-shell, not here: this list only says which
         addresses exist. */
      "admin",
      "eval",
      "feedback",
      "elysia",
      "theme",
      "display",
      "login",
      "files",
    ];
    const validatedPage = validPages.includes(pageParam) ? pageParam : "chat";

    // If invalid page, redirect to chat
    if (pageParam !== validatedPage) {
      const currentParams: Record<string, unknown> = {};
      searchParams.forEach((value, key) => {
        if (key !== "page") {
          currentParams[key] = value;
        }
      });

      const url = `${window.location.pathname}?${new URLSearchParams({ page: "chat", ...currentParams }).toString()}`;
      window.history.replaceState(null, "", url);
    }

    setCurrentPage(validatedPage);
  }, [searchParams]);

  return (
    <RouterContext.Provider
      value={{
        currentPage,
        changePage,
      }}
    >
      {children}
    </RouterContext.Provider>
  );
};
