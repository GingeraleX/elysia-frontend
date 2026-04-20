"use client";

import React, { useContext, useEffect, useRef, useState } from "react";

import { Button } from "../../../components/ui/button";
import { CollectionContext } from "../contexts/collection-context";
import { Skeleton } from "../../../components/ui/skeleton";
import DataTable from "./data-table";
import { SessionContext } from "../contexts/session-context";
import { usePathname, useSearchParams } from "next/navigation";
import { FaSearch } from "react-icons/fa";
import { IoClose } from "react-icons/io5";

import { Collection, Vectorizer } from "@/domain/objects";
import { MetadataPayload } from "@/domain/payloads";
import { Input } from "../../../components/ui/input";
import { MdOutlineKeyboardArrowRight } from "react-icons/md";
import { MdOutlineKeyboardArrowLeft } from "react-icons/md";
import { RouterContext } from "../contexts/router-context";

import { useCollectionData } from "./hooks/use-collection-data";
import { useCollectionMetadata } from "./hooks/use-collection-metadata";
import { useCollectionMetadataEditor } from "./hooks/use-collection-metadata-editor";
import CollectionBreadcrumb from "./components/collection-breadcrumb";
import ViewToggleMenu from "./components/view-toggle-menu";
import DataConfig from "./data-config";
import DataMetadata from "./data-metadata";
import { motion } from "framer-motion";
import { useLocalization } from "~/components/contexts/localization-context";
import { LuFile, LuDownload, LuTrash2 } from "react-icons/lu";
import { Badge } from "../../../components/ui/badge";
import { Separator } from "../../../components/ui/separator";
import { ToastContext } from "../contexts/toast-context";
import { downloadFileRecords } from "@/lib/api/download-file-records";
import { deleteFileRecords } from "@/lib/api/delete-file-records";

const DataExplorer = () => {
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const { changePage } = useContext(RouterContext);
  const { showErrorToast, showSuccessToast } = useContext(ToastContext);

  const [collection, setCollection] = useState<Collection | null>(null);
  const { collections, fetchCollections } = useContext(CollectionContext);
  const { id } = useContext(SessionContext);

  const {
    collectionData,
    ascending,
    setAscending,
    sortOn,
    setSortOn,
    page,
    setPage,
    pageSize,
    query,
    setQuery,
    usingQuery,
    loadCollectionData,
    loadingData,
  } = useCollectionData({
    collection: collection ?? null,
    id: typeof id === "string" ? id : null,
  });

  const { collectionMetadata, metadataRows, loadCollectionMetadata } = useCollectionMetadata({
    collection: collection ?? null,
    id: typeof id === "string" ? id : null,
  });

  // Keep a stable ref so the event-listener effect doesn't re-register on every render
  // (loadCollectionMetadata is recreated each render inside useCollectionMetadata).
  const loadMetadataRef = useRef(loadCollectionMetadata);
  useEffect(() => {
    loadMetadataRef.current = loadCollectionMetadata;
  });

  // Reload metadata when ProcessingContext fires "collection-analysis-complete"
  // for the currently displayed collection.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ collectionName: string }>).detail;
      if (collection && detail?.collectionName === collection.name) {
        loadMetadataRef.current();
      }
    };
    window.addEventListener("collection-analysis-complete", handler);
    return () => window.removeEventListener("collection-analysis-complete", handler);
  }, [collection]); // only re-register when the viewed collection changes

  const [loadingCollection, setLoadingCollection] = useState(false);
  const [view, setView] = useState<"table" | "metadata" | "configuration" | "files">("table");
  const [deleteConfirm, setDeleteConfirm] = useState<{ filename: string } | null>(null);
  const [deletingFile, setDeletingFile] = useState<string | null>(null);
  const [maxPage, setMaxPage] = useState(0);
  const [globalVectorizer, setGlobalVectorizer] = useState<{
    vectorizer: string;
    model: string;
  } | null>(null);
  const [vectorizerNoteVisible, setVectorizerNoteVisible] = useState(true);

  const metadataEditor = useCollectionMetadataEditor({
    collection,
    id: typeof id === "string" ? id : null,
    collectionMetadata,
    metadataRows,
    collectionDataProperties: collectionData?.properties || {},
    reloadMetadata: loadCollectionMetadata,
  });
  const { t } = useLocalization();

  const triggerAscending = () => {
    setAscending((prev) => !prev);
  };

  const handleAscending = (ascending: boolean) => {
    setAscending(ascending);
  };

  const routerSetPage = (page: number) => {
    changePage("collection", { page_number: page.toString() }, false);
  };

  const routerSetSortOn = (sort_on: string) => {
    if (sortOn === sort_on) {
      triggerAscending();
    } else {
      // Back to the first page: page 5 of the previous ordering says nothing
      // about page 5 of the new one.
      changePage("collection", { sort_on: sort_on, page_number: "1" }, false);
      handleAscending(true);
    }
  };

  const pageUp = () => {
    if (!collection) return;
    if (page + 1 > maxPage) return;
    if (usingQuery && collectionData?.items?.length !== pageSize) return;
    routerSetPage(page + 1);
  };

  const pageDown = () => {
    if (page === 1) return;
    routerSetPage(page - 1);
  };

  const processGlobalVectorizer = (
    // Null means "this collection has no schema vectorizer": the metadata and the
    // fallback chain still decide what to show.
    vectorizer: Vectorizer | null,
    metadata: MetadataPayload | null,
    col?: typeof collection,
  ) => {
    // Priority 1: actual runtime embedding model stored in metadata_json during ingestion.
    // This is always accurate — it records which model actually produced the vectors.
    const targetCol = col ?? collection;
    if (targetCol?.metadata_json) {
      try {
        const meta = JSON.parse(targetCol.metadata_json);
        if (meta.embedder_model) {
          // Derive a human-readable provider label from the model name
          const modelStr: string = meta.embedder_model;
          let providerLabel = "local";
          if (modelStr.includes("gemini")) providerLabel = "google";
          else if (modelStr.includes("openai") || modelStr.includes("text-embedding"))
            providerLabel = "openai";
          else if (modelStr.includes("cohere")) providerLabel = "cohere";
          else if (
            modelStr.includes("nomic") ||
            modelStr.includes("mxbai") ||
            modelStr.includes("bge") ||
            modelStr.includes("all-mini")
          )
            providerLabel = "local";
          setGlobalVectorizer({ vectorizer: providerLabel, model: modelStr });
          return;
        }
      } catch {
        /* ignore */
      }
    }

    // Priority 2: Weaviate schema vectorizer (set at class-creation time).
    // Only used when metadata_json has no embedder_model (older collections).
    if (vectorizer?.global?.model && vectorizer.global.vectorizer) {
      setGlobalVectorizer({
        vectorizer: vectorizer.global.vectorizer,
        model: vectorizer.global.model,
      });
    } else if (
      metadata?.metadata?.vectorizer?.vectorizer &&
      metadata?.metadata?.vectorizer?.model
    ) {
      setGlobalVectorizer({
        vectorizer: metadata.metadata.vectorizer.vectorizer,
        model: metadata.metadata.vectorizer.model,
      });
    } else {
      setGlobalVectorizer(null);
    }
  };

  useEffect(() => {
    const collection_param = searchParams.get("source") ?? null;
    if (collection_param) {
      const _collection = collections.find((c) => c.name === collection_param);
      if (_collection) {
        setCollection(_collection);
        const max_pages = Math.ceil(_collection.total / pageSize);
        setMaxPage(max_pages);

        const page_param = searchParams.get("page_number");
        if (page_param) {
          const _page = parseInt(page_param);
          if (_page > max_pages) {
            setPage(max_pages);
          } else {
            setPage(Number.isNaN(_page) ? 1 : _page);
          }
        } else {
          setPage(1);
        }

        const sort_on_param = searchParams.get("sort_on");
        setSortOn(typeof sort_on_param === "string" ? sort_on_param : null);
      }
    }
    // pageSize/setPage/setSortOn are stable setters; resync only on route/collection change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams, collections]);

  useEffect(() => {
    if (collection) {
      if (collection.vectorizer) {
        processGlobalVectorizer(collection.vectorizer, collectionMetadata, collection);
      } else {
        // No schema vectorizer but might still have metadata_json embedder_model
        processGlobalVectorizer(null, collectionMetadata, collection);
      }
    }
    // processGlobalVectorizer is stable; recompute when the collection or its metadata changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection, collectionMetadata]);

  useEffect(() => {
    if (collections.length > 0 && collection) {
      setLoadingCollection(false);
    } else {
      setLoadingCollection(true);
    }
  }, [collection, collections]);

  useEffect(() => {
    loadCollectionData();
    // loadCollectionData is stable; reload when the pagination/sort/collection inputs change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, ascending, sortOn, collection, id]);

  useEffect(() => {
    loadCollectionMetadata();
    // loadCollectionMetadata is stable; reload when the selected collection changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection, id]);

  return (
    <div className="flex flex-col w-full gap-2 min-h-0 items-center justify-start h-full">
      {/* Breadcrumb + Tab Menu */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-2 mb-2 w-full">
        <CollectionBreadcrumb collectionName={collection ? collection.name : undefined} />
        {/* Menu */}
        <div className="flex justify-end sm:ml-auto">
          <ViewToggleMenu view={view} setView={setView} processed={!!collection?.processed} />
        </div>
      </div>

      <div className="flex flex-col w-full gap-6 h-full">
        {collection && !collection.processed && !loadingCollection && (
          <div className="flex flex-row justify-between items-center w-full bg-warning/10 text-warning border border-warning p-2 rounded-md">
            <div className="flex flex-col gap-1 items-start justify-start">
              <p className="text-sm font-bold text-warning">{t("data.warning")}</p>
              <p className="text-sm ">{t("data.collectionNotAnalyzed")}</p>
            </div>
          </div>
        )}

        {collection &&
          collectionMetadata &&
          vectorizerNoteVisible &&
          !globalVectorizer &&
          collection.processed &&
          !(
            collectionMetadata?.metadata.named_vectors &&
            collectionMetadata.metadata.named_vectors.length > 0
          ) &&
          !globalVectorizer && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.3,
                type: "tween",
                delay: 0.2,
              }}
              className="flex flex-row justify-between items-center w-full border border-highlight bg-highlight/10 p-2 rounded-md"
            >
              <div className="flex flex-col gap-1 items-start justify-start">
                <div className="flex flex-row gap-1 items-center justify-between w-full">
                  <p className="text-sm font-bold text-highlight">{t("general.note")}</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setVectorizerNoteVisible(false)}
                    className="h-auto p-1 text-highlight hover:text-highlight hover:bg-highlight/20"
                    aria-label="Close note"
                  >
                    <IoClose size={16} />
                  </Button>
                </div>
                <p className="text-sm ">{t("data.noVectorizerNote")} </p>
                <a
                  href="https://docs.weaviate.io/weaviate/model-providers"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-highlight underline hover:no-underline text-sm"
                >
                  {t("data.viewWeaviateDocs")}
                </a>
              </div>
            </motion.div>
          )}

        {/* Main */}
        <div className="flex flex-col gap-3 w-full pb-16 rounded-md flex-1 min-h-0 min-w-0">
          {view === "table" && (
            <>
              <div className="flex flex-col w-full gap-4">
                {/* Search */}
                <div
                  className="flex flex-row gap-1 w-full items-center justify-center"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      loadCollectionData();
                    }
                  }}
                >
                  <Input
                    type="text"
                    placeholder={
                      t("data.searchCollection") + " " + (collection?.name || "collection")
                    }
                    value={query}
                    className="text-sm placeholder:text-secondary placeholder:text-sm"
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <Button
                    className="bg-accent/10 border border-accent hover:bg-accent/20 w-9 h-9"
                    onClick={() => loadCollectionData()}
                  >
                    <FaSearch className="text-accent" />
                  </Button>
                </div>
                {/* Bottom Menu */}
                <div className="flex flex-col-reverse md:flex-row gap-2 md:gap-1 w-full">
                  <div className="hidden md:block w-1/3"></div>
                  {/* Pagination */}
                  <div className="flex items-center justify-center w-full md:w-1/3">
                    <div className="flex items-center justify-center gap-2">
                      <Button
                        variant="ghost"
                        disabled={page === 1}
                        onClick={() => pageDown()}
                        className="w-8 h-8"
                      >
                        <MdOutlineKeyboardArrowLeft />
                      </Button>
                      {!usingQuery ? (
                        <p className="text-primary text-xs font-light">
                          {t("data.page") + " " + page + " " + t("data.of") + " " + maxPage}
                        </p>
                      ) : (
                        <p className="text-primary text-xs font-light">
                          {t("data.page") + " " + page}
                        </p>
                      )}
                      <Button
                        variant="ghost"
                        disabled={page === maxPage}
                        onClick={() => pageUp()}
                        className="w-8 h-8"
                      >
                        <MdOutlineKeyboardArrowRight />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
              <motion.div
                className="flex-1 min-h-0 min-w-0 mb-16"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.3,
                  type: "tween",
                  delay: 0.2,
                }}
              >
                {loadingCollection && !collectionData && !loadingData ? (
                  <div className="flex flex-col gap-2 items-start justify-start w-full h-full fade-in overflow-auto">
                    {[...Array(10)].map((_, i) => (
                      <Skeleton key={i} className="w-full h-[25px] rounded-sm" />
                    ))}
                  </div>
                ) : (
                  <DataTable
                    data={collectionData?.items || []}
                    header={collectionData?.properties || {}}
                    setSortOn={routerSetSortOn}
                    ascending={ascending}
                    sortOn={sortOn || ""}
                    stickyHeaders={true}
                    maxHeight="100%"
                    loadingData={loadingData}
                  />
                )}
              </motion.div>
            </>
          )}
          {view === "metadata" && (
            <DataMetadata
              collectionMetadata={collectionMetadata}
              metadataEditor={metadataEditor}
              collectionDataProperties={collectionData?.properties || {}}
            />
          )}
          {/* Configuration */}
          {view === "configuration" && collection && (
            <DataConfig
              collection={collection}
              collectionMetadata={collectionMetadata}
              metadataEditor={metadataEditor}
              globalVectorizer={globalVectorizer}
            />
          )}
          {/* Files */}
          {view === "files" &&
            collection &&
            (() => {
              let sourceFiles: string[] = [];
              let ingestedAt: string | undefined;
              if (collection.metadata_json) {
                try {
                  const meta = JSON.parse(collection.metadata_json);
                  sourceFiles = (meta?.source_files as string[]) ?? [];
                  ingestedAt = meta?.ingested_at as string | undefined;
                } catch {
                  /* ignore */
                }
              }
              const formatDate = (iso?: string) => {
                if (!iso) return "—";
                try {
                  return new Date(iso).toLocaleDateString();
                } catch {
                  return "—";
                }
              };
              const handleDownload = async (filename: string) => {
                try {
                  await downloadFileRecords(collection.name, filename);
                } catch (err) {
                  showErrorToast("Download failed", (err as Error).message);
                }
              };
              const handleDeleteConfirm = async (filename: string) => {
                setDeletingFile(filename);
                try {
                  const result = await deleteFileRecords(collection.name, filename);
                  if (result.success) {
                    showSuccessToast(
                      t("data.fileDeleted") || "File deleted",
                      `${result.deleted_count} ${t("data.records")}`,
                    );
                    // Refresh collections so source_files list and record count update.
                    // fetchCollections updates the context; the useEffect that watches
                    // collections + searchParams will re-sync the local collection state.
                    fetchCollections();
                  } else {
                    showErrorToast(
                      t("data.deleteFailed") || "Delete failed",
                      result.error ?? "Unknown error",
                    );
                  }
                } catch (err) {
                  showErrorToast(t("data.deleteFailed") || "Delete failed", (err as Error).message);
                } finally {
                  setDeletingFile(null);
                  setDeleteConfirm(null);
                }
              };
              return (
                <motion.div
                  // Same box as the table view: flex-1 + min-h-0 caps the height at the
                  // space left under the breadcrumb, and overflow-y-auto makes the list
                  // itself scroll. Without them this list grew past the viewport while
                  // its ancestors are h-full/overflow-hidden, so a collection with more
                  // than a screenful of files simply could not be scrolled.
                  className="flex flex-col gap-3 w-full flex-1 min-h-0 overflow-y-auto mb-16 pr-1"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  {sourceFiles.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-3 py-16 text-secondary">
                      <LuFile size={48} className="opacity-40" />
                      <p className="text-sm">{t("data.noFileMetadata")}</p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 px-1">
                        <Badge className="text-xs bg-accent/10 text-accent border-accent/20">
                          {sourceFiles.length}{" "}
                          {sourceFiles.length !== 1
                            ? t("data.files_count_other")
                            : t("data.files_count_one")}
                        </Badge>
                        {ingestedAt && (
                          <span className="text-xs text-secondary">{formatDate(ingestedAt)}</span>
                        )}
                      </div>
                      <Separator />
                      {sourceFiles.map((filename, idx) => {
                        const isConfirming = deleteConfirm?.filename === filename;
                        const isDeleting = deletingFile === filename;
                        return (
                          <motion.div
                            key={idx}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.04 }}
                            className="flex items-center justify-between gap-3 px-4 py-3 rounded-md bg-background_alt border border-foreground hover:bg-foreground/5 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <LuFile size={14} className="text-secondary shrink-0" />
                              <p className="text-primary text-sm truncate">{filename}</p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-secondary hover:text-primary"
                                onClick={() => handleDownload(filename)}
                              >
                                <LuDownload size={12} />
                              </Button>
                              {isConfirming ? (
                                <div className="flex items-center gap-1">
                                  <span className="text-xs text-destructive">
                                    {t("data.delete")}
                                  </span>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    className="text-xs h-6 px-2"
                                    disabled={isDeleting}
                                    onClick={() => handleDeleteConfirm(filename)}
                                  >
                                    {isDeleting ? "…" : t("general.yes")}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-xs h-6 px-2"
                                    onClick={() => setDeleteConfirm(null)}
                                  >
                                    {t("general.no")}
                                  </Button>
                                </div>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-secondary hover:text-destructive"
                                  onClick={() => setDeleteConfirm({ filename })}
                                >
                                  <LuTrash2 size={12} />
                                </Button>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}
                    </>
                  )}
                </motion.div>
              );
            })()}
        </div>
      </div>
    </div>
  );
};

export default DataExplorer;
