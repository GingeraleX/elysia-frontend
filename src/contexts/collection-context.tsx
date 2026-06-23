"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Collection } from "@/domain/objects";
import { getCollectionsResult, getGuestCollectionsResult } from "@/lib/api/get-collections";
import { SessionContext } from "./session-context";
import { AuthContext } from "./auth-context";
import { deleteCollectionMetadata } from "@/lib/api/delete-collection-metadata";
import { ToastContext } from "./toast-context";
import { useLocalization } from "./localization-context";
import { createRequestOrder } from "./collection/collection-request-order";
// example_prompts removed — replaced by context-aware generation in getRandomPrompts

export const CollectionContext = createContext<{
  collections: Collection[];
  /** Set when the list call was refused, so the UI can say why it is empty. */
  collectionsError: string | null;
  fetchCollections: () => void;
  loadingCollections: boolean;
  deleteCollection: (collection_name: string) => void;
  getRandomPrompts: (amount: number) => string[];
}>({
  collections: [],
  collectionsError: null,
  fetchCollections: () => {},
  loadingCollections: false,
  deleteCollection: () => {},
  getRandomPrompts: () => [],
});

export const CollectionProvider = ({ children }: { children: React.ReactNode }) => {
  const { id, fetchCollectionFlag } = useContext(SessionContext);
  const { isGuest } = useContext(AuthContext) ?? { isGuest: false };
  const { showErrorToast, showSuccessToast } = useContext(ToastContext);
  // Starter questions and toasts follow the UI language. {brand} is injected
  // automatically by t() from the locale templates.
  const { t } = useLocalization();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [collectionsError, setCollectionsError] = useState<string | null>(null);
  const [loadingCollections, setLoadingCollections] = useState(false);
  const toastRef = useRef({ showErrorToast, showSuccessToast });
  const lastFetchedIdRef = useRef<string | null>(null);
  /**
   * The order the list's answers arrive in.
   *
   * Two fetches are in flight at once whenever the account changes, and the
   * older one can resolve last — which used to write an empty list over a
   * populated one. Only the newest answer is applied.
   */
  const requestOrderRef = useRef(createRequestOrder());

  // Keep toast functions in ref so effect doesn't depend on them
  useEffect(() => {
    toastRef.current = { showErrorToast, showSuccessToast };
  }, [showErrorToast, showSuccessToast]);

  // Core fetch logic shared by every trigger.
  // Guests have no tenant of their own: the device fingerprint they pass as a
  // user id is not in UserTenantRole, so the tenant-scoped list is empty. They
  // read the showcase tenant's collections instead.
  const fetchCollectionsInternal = async () => {
    if (!isGuest && !id) {
      if (process.env.NODE_ENV === "development") {
        console.log(`[CollectionContext] fetchCollectionsInternal called but id is empty`);
      }
      return;
    }

    // Every fetch is numbered, and only the newest answer is applied.
    const requestId = requestOrderRef.current.begin();

    setLoadingCollections(true);
    try {
      if (process.env.NODE_ENV === "development") {
        console.log(
          isGuest
            ? `[CollectionContext] Calling guest showcase collections API`
            : `[CollectionContext] Calling getCollections API for id: ${id}`,
        );
      }
      const result = isGuest ? await getGuestCollectionsResult() : await getCollectionsResult(id);
      if (!requestOrderRef.current.isCurrent(requestId)) {
        // A newer fetch has started: this answer belongs to an identity the
        // workspace has already left, and applying it would empty the list.
        return;
      }
      if (process.env.NODE_ENV === "development") {
        console.log(`[CollectionContext] Received ${result.collections.length} collections`);
      }
      setCollections(result.collections);
      setCollectionsError(result.error);
      if (result.error) {
        // Nothing to show and a reason to show it: the workspace renders the
        // refusal instead of pretending the tenant has no data.
        console.warn(`[CollectionContext] collections refused: ${result.error}`);
      }
      if (result.collections.length > 0) {
        toastRef.current.showSuccessToast(
          t("collections.loaded", { count: result.collections.length }),
        );
      } else if (process.env.NODE_ENV === "development") {
        console.log(`[CollectionContext] No collections found for user`);
      }
    } catch (error) {
      if (!requestOrderRef.current.isCurrent(requestId)) return;
      console.error(`[CollectionContext] Error fetching collections:`, error);
      setCollectionsError("request_failed");
      toastRef.current.showErrorToast(t("collections.failedLoad"), String(error));
    } finally {
      // The loading flag belongs to the newest fetch; a stale one must not
      // clear it while the current one is still running.
      if (requestOrderRef.current.isCurrent(requestId)) {
        setLoadingCollections(false);
      }
    }
  };

  // Single fetch trigger: the id becoming available (first load, account switch)
  // and the refresh flag toggled by SessionContext both land here. Without this
  // the Data page stayed empty until the user pressed Refresh, and guest mode
  // never asked for anything at all.
  const flagRef = useRef(fetchCollectionFlag);
  useEffect(() => {
    const flagChanged = flagRef.current !== fetchCollectionFlag;
    flagRef.current = fetchCollectionFlag;

    if (!isGuest && !id) {
      setCollections([]);
      lastFetchedIdRef.current = null;
      // The identity is gone: an answer still in flight must not repopulate
      // the list that was just cleared with it.
      requestOrderRef.current.invalidate();
      return;
    }

    const fetchKey = isGuest ? "guest" : id;
    if (!flagChanged && lastFetchedIdRef.current === fetchKey) {
      if (process.env.NODE_ENV === "development") {
        console.log(`[CollectionContext] Skipping duplicate fetch for: ${fetchKey}`);
      }
      return;
    }

    if (process.env.NODE_ENV === "development") {
      console.log(`[CollectionContext] Fetching collections for: ${fetchKey}`);
    }
    lastFetchedIdRef.current = fetchKey;
    fetchCollectionsInternal();
    // fetchCollectionsInternal is stable; refetch only when the user/guest/flag changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isGuest, fetchCollectionFlag]);

  const fetchCollections = async () => {
    if (!isGuest && !id) return;

    await fetchCollectionsInternal();
  };

  const deleteCollection = async (collection_name: string) => {
    if (isGuest) {
      toastRef.current.showErrorToast(t("guest.title"), t("guest.signInModifyCollections"));
      return;
    }
    if (!id) return;
    const result = await deleteCollectionMetadata(id, collection_name);

    if (result.error) {
      toastRef.current.showErrorToast(t("collections.failedRemoveAnalysis"), result.error);
    } else {
      toastRef.current.showSuccessToast(
        t("collections.analysisRemoved"),
        t("collections.analysisRemovedDesc", { name: collection_name }),
      );
      // Refetch after deletion
      await fetchCollections();
    }
  };

  const getRandomPrompts = (amount: number = 4) => {
    // 1. Prefer per-collection prompts stored from analysis.
    //    These are tenant data generated at ingestion time and intentionally
    //    keep their generation-time language (content, not UI chrome).
    const collectionPrompts = collections.reduce((acc: string[], collection) => {
      return acc.concat(collection.prompts || []);
    }, []);
    if (collectionPrompts.length > 0) {
      return [...collectionPrompts].sort(() => 0.5 - Math.random()).slice(0, amount);
    }

    // 2. Derive questions from analyzed collections (have metadata_json)
    const analyzedCollections = collections.filter((c) => c.processed && c.metadata_json);
    if (analyzedCollections.length > 0) {
      const derived: string[] = [];
      for (const col of analyzedCollections) {
        // Human-readable collection label: strip tenant prefix, underscores → spaces, trim trailing _
        const label = col.name
          .replace(/^[a-f0-9-]{8,}_/i, "") // strip leading UUID-like prefix
          .replace(/_+/g, " ")
          .replace(/\s+$/, "")
          .trim();

        // Parse metadata for richer question generation
        let meta: Record<string, unknown> = {};
        try {
          meta = JSON.parse(col.metadata_json!);
        } catch {
          /* ignore */
        }

        const recordCount = (meta.record_count as number | undefined) ?? col.total ?? 0;
        const sourceFiles = (meta.source_files as string[] | undefined) ?? [];

        derived.push(t("chat.starters.datasetContent", { label }));
        // File names are the most concrete thing available without touching the
        // records: "What are the main findings in Piani e listino 2026?" beats
        // "What trends can you identify in Prodotto?".
        for (const file of sourceFiles.slice(0, 2)) {
          const readable = file
            .replace(/\.[^.]+$/, "")
            .replace(/[-_]+/g, " ")
            .trim();
          if (readable) derived.push(t("chat.starters.mainFindings", { file: readable }));
        }
        derived.push(t("chat.starters.summarizeInsights", { label }));
        if (recordCount > 0) derived.push(t("chat.starters.importantRecords", { label }));
        derived.push(t("chat.starters.trends", { label }));
        derived.push(t("chat.starters.breakdown", { label }));
      }
      if (derived.length > 0) {
        return [...derived].sort(() => 0.5 - Math.random()).slice(0, amount);
      }
    }

    // 3. Collections exist but not yet analyzed — prompt to explore them
    if (collections.length > 0) {
      const names = collections.map((c) => c.name.replace(/_+/g, " ").trim());
      return [
        t("chat.starters.collectionContents", { label: names[0] ?? "" }),
        t("chat.starters.summarizeSources"),
        t("chat.starters.importedData"),
        t("chat.starters.knowledgeOverview"),
      ].slice(0, amount);
    }

    // 4. No collections at all — product capability questions
    return [
      t("chat.starters.helpMe"),
      t("chat.starters.importData"),
      t("chat.starters.fileTypes"),
      t("chat.starters.howSearch"),
    ].slice(0, amount);
  };

  return (
    <CollectionContext.Provider
      value={{
        collections,
        collectionsError,
        fetchCollections,
        loadingCollections,
        deleteCollection,
        getRandomPrompts,
      }}
    >
      {children}
    </CollectionContext.Provider>
  );
};
