"use client";

import React, { useContext, useEffect, useRef, useState } from "react";

import { Button } from "../../components/ui/button";
import { CollectionContext } from "../../contexts/collection-context";
import { SkeletonText } from "../../components/loading/skeleton-text";
import DataTable from "./data-table";
import { SessionContext } from "../../contexts/session-context";
import { usePathname, useSearchParams } from "next/navigation";
import { FaSearch } from "react-icons/fa";
import { IoClose } from "react-icons/io5";

import { Collection, Vectorizer } from "@/domain/objects";
import { MetadataPayload } from "@/domain/payloads";
import { Input } from "../../components/ui/input";
import { Field, FieldLabel } from "../../components/ui/field";
import { MdOutlineKeyboardArrowRight } from "react-icons/md";
import { MdOutlineKeyboardArrowLeft } from "react-icons/md";
import { RouterContext } from "../../contexts/router-context";

import { useCollectionData } from "./hooks/use-collection-data";
import { useCollectionMetadata } from "./hooks/use-collection-metadata";
import { useCollectionMetadataEditor } from "./hooks/use-collection-metadata-editor";
import CollectionBreadcrumb from "./components/collection-breadcrumb";
import ViewToggleMenu from "./components/view-toggle-menu";
import DataConfig from "./data-config";
import DataMetadata from "./data-metadata";
import { motion } from "framer-motion";
import { useLocalization } from "@/contexts/localization-context";
import CollectionFilesPanel from "./components/collection-files-panel";
import { resolveGlobalVectorizer } from "./resolve-global-vectorizer";

const DataExplorer = () => {
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const { changePage } = useContext(RouterContext);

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
    setGlobalVectorizer(resolveGlobalVectorizer(vectorizer, metadata, col ?? collection));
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
                  {/* The label is there for the screen reader and for the form of
                      the field; a search box that is only a placeholder has no
                      name for anyone who cannot see the placeholder. */}
                  <Field className="flex-1">
                    <FieldLabel htmlFor="collection-search" className="sr-only">
                      {t("data.searchCollection")}
                    </FieldLabel>
                    <Input
                      id="collection-search"
                      type="text"
                      placeholder={
                        t("data.searchCollection") + " " + (collection?.name || "collection")
                      }
                      value={query}
                      className="text-sm placeholder:text-secondary placeholder:text-sm"
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </Field>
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
                  <div className="w-full h-full fade-in overflow-auto">
                    <SkeletonText lines={10} lineClassName="h-[25px]" />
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
          {view === "files" && collection && (
            <CollectionFilesPanel collection={collection} onDeleted={fetchCollections} />
          )}
        </div>
      </div>
    </div>
  );
};

export default DataExplorer;
