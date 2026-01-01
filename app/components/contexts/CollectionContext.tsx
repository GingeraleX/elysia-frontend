"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Collection } from "@/app/types/objects";
import { getCollections, getGuestCollections } from "@/app/api/getCollections";
import { SessionContext } from "./SessionContext";
import { AuthContext } from "./AuthContext";
import { deleteCollectionMetadata } from "@/app/api/deleteCollectionMetadata";
import { ToastContext } from "./ToastContext";
import { getBrandName } from "@/app/config/brand";
// example_prompts removed — replaced by context-aware generation in getRandomPrompts

export const CollectionContext = createContext<{
  collections: Collection[];
  fetchCollections: () => void;
  loadingCollections: boolean;
  deleteCollection: (collection_name: string) => void;
  getRandomPrompts: (amount: number) => string[];
}>({
  collections: [],
  fetchCollections: () => {},
  loadingCollections: false,
  deleteCollection: () => {},
  getRandomPrompts: () => [],
});

export const CollectionProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { id, fetchCollectionFlag } = useContext(SessionContext);
  const { isGuest } = useContext(AuthContext) ?? { isGuest: false };
  const { showErrorToast, showSuccessToast } = useContext(ToastContext);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loadingCollections, setLoadingCollections] = useState(false);
  const toastRef = useRef({ showErrorToast, showSuccessToast });
  const lastFetchedIdRef = useRef<string | null>(null);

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
      console.log(`[CollectionContext] fetchCollectionsInternal called but id is empty`);
      return;
    }

    setLoadingCollections(true);
    try {
      console.log(
        isGuest
          ? `[CollectionContext] Calling guest showcase collections API`
          : `[CollectionContext] Calling getCollections API for id: ${id}`
      );
      const result = isGuest ? await getGuestCollections() : await getCollections(id);
      console.log(`[CollectionContext] Received ${result.length} collections`);
      setCollections(result);
      if (result.length > 0) {
        toastRef.current.showSuccessToast(`${result.length} Collections Loaded`);
      } else {
        console.log(`[CollectionContext] No collections found for user`);
      }
    } catch (error) {
      console.error(`[CollectionContext] Error fetching collections:`, error);
      toastRef.current.showErrorToast("Failed to load collections", String(error));
    } finally {
      setLoadingCollections(false);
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
      return;
    }

    const fetchKey = isGuest ? "guest" : id;
    if (!flagChanged && lastFetchedIdRef.current === fetchKey) {
      console.log(`[CollectionContext] Skipping duplicate fetch for: ${fetchKey}`);
      return;
    }

    console.log(`[CollectionContext] Fetching collections for: ${fetchKey}`);
    lastFetchedIdRef.current = fetchKey;
    fetchCollectionsInternal();
  }, [id, isGuest, fetchCollectionFlag]);

  const fetchCollections = async () => {
    if (!isGuest && !id) return;

    await fetchCollectionsInternal();
  };

  const deleteCollection = async (collection_name: string) => {
    if (isGuest) {
      toastRef.current.showErrorToast(
        "Guest Mode",
        "Sign in to modify collections."
      );
      return;
    }
    if (!id) return;
    const result = await deleteCollectionMetadata(id, collection_name);

    if (result.error) {
      toastRef.current.showErrorToast("Failed to Remove Analysis", result.error);
    } else {
      toastRef.current.showSuccessToast(
        "Analysis Removed",
        `Analysis for "${collection_name}" has been removed successfully.`
      );
      // Refetch after deletion
      await fetchCollections();
    }
  };

  const getRandomPrompts = (amount: number = 4) => {
    // 1. Prefer per-collection prompts stored from analysis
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
        try { meta = JSON.parse(col.metadata_json!); } catch { /* ignore */ }

        const recordCount = (meta.record_count as number | undefined) ?? col.total ?? 0;
        const sourceFile = (meta.source_files as string[] | undefined)?.[0] ?? "";

        derived.push(`What does the ${label} dataset contain?`);
        derived.push(`Summarize the key insights from ${label}`);
        if (recordCount > 0) derived.push(`Show me the most important records from ${label}`);
        if (sourceFile) derived.push(`What are the main findings in ${sourceFile.replace(/\.[^.]+$/, "")}?`);
        derived.push(`What trends can you identify in ${label}?`);
        derived.push(`Give me a breakdown of the data in ${label}`);
      }
      if (derived.length > 0) {
        return [...derived].sort(() => 0.5 - Math.random()).slice(0, amount);
      }
    }

    // 3. Collections exist but not yet analyzed — prompt to explore them
    if (collections.length > 0) {
      const names = collections.map((c) =>
        c.name.replace(/_+/g, " ").trim()
      );
      return [
        `What's in the ${names[0]} collection?`,
        "Summarize the available data sources",
        "What can you tell me about my imported data?",
        "Show me an overview of the knowledge base",
      ].slice(0, amount);
    }

    // 4. No collections at all — product capability questions
    return [
      "What can you help me with?",
      `How do I import data into ${getBrandName()}?`,
      "What types of files can I upload for analysis?",
      `How does ${getBrandName()} search through my documents?`,
    ].slice(0, amount);
  };

  return (
    <CollectionContext.Provider
      value={{
        collections,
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
