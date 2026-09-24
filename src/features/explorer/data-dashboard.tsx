"use client";

import React, { useContext, useEffect, useState } from "react";

import { Button } from "../../components/ui/button";
import { Notice } from "../../components/ui/notice";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../components/ui/tooltip";

import { Collection } from "@/domain/objects";
import { LoadingIndicator } from "@/components/loading/loading-indicator";

import { CollectionContext } from "../../contexts/collection-context";
import { SessionContext } from "../../contexts/session-context";
import { ToastContext } from "../../contexts/toast-context";

import DashboardButton from "./components/data-dashboard-button";
import DataKPI from "./components/data-kpi";

import { IoTrash, IoWarningOutline } from "react-icons/io5";
import { LuDatabase } from "react-icons/lu";
import { RiFilePaperLine } from "react-icons/ri";
import { FaSortAlphaDown, FaSortAlphaUp, FaSortNumericDown, FaSortNumericUp } from "react-icons/fa";
import { IoIosRefresh } from "react-icons/io";
import { TbDatabaseImport } from "react-icons/tb";
import { IoChevronDown, IoChevronUp } from "react-icons/io5";
import { RouterContext } from "../../contexts/router-context";
import { ProcessingContext } from "../../contexts/processing-context";
import { deleteAllCollectionMetadata } from "@/lib/api/delete-all-collection-metadata";
import DeleteButton from "../../components/navigation/delete-button";
import { motion } from "framer-motion";
import { useLocalization } from "@/contexts/localization-context";
import { useAuth } from "../../contexts/auth-context";
import { useTheme } from "@/features/theme/theme-context";

const Dashboard: React.FC = () => {
  const { collections, deleteCollection, fetchCollections, loadingCollections } =
    useContext(CollectionContext);
  const { id } = useContext(SessionContext);
  const { currentToasts, showErrorToast } = useContext(ToastContext);
  const { triggerAnalysis } = useContext(ProcessingContext);
  const { changePage } = useContext(RouterContext);
  const { t } = useLocalization();
  const { isGuest } = useAuth();
  const { theme } = useTheme();
  const isEnviria = theme.layout.layoutPreset === "enviria";

  const [processedCollections, setProcessedCollections] = useState(0);
  const [unprocessedCollections, setUnprocessedCollections] = useState(0);
  const [processedObjects, setProcessedObjects] = useState(0);
  const [unprocessedObjects, setUnprocessedObjects] = useState(0);

  const [collapsedUnknownSources, setCollapsedUnknownSources] = useState(true);
  const [collapsedAvailableSources, setCollapsedAvailableSources] = useState(false);

  const [sortBy, setSortBy] = useState<"name" | "total">("name");
  const [sortASC, setSortASC] = useState(true);

  useEffect(() => {
    const processedCount = collections.filter((collection) => collection.processed).length;
    setProcessedCollections(processedCount);
    setProcessedObjects(
      collections
        .filter((collection) => collection.processed)
        .reduce((acc, collection) => acc + collection.total, 0),
    );
    setUnprocessedCollections(collections.filter((collection) => !collection.processed).length);
    setUnprocessedObjects(
      collections
        .filter((collection) => !collection.processed)
        .reduce((acc, collection) => acc + collection.total, 0),
    );

    // Auto-expand unanalyzed collections when no processed collections exist
    setCollapsedUnknownSources(processedCount > 0);
  }, [collections]);

  const selectCollection = (collection: Collection) => {
    changePage("collection", { source: collection.name }, true);
  };

  // Wrapper for analysis to pass collection name and tenant ID
  const handleTriggerAnalysis = async (collectionName: string) => {
    if (!id) {
      showErrorToast("Error analyzing collection", "User ID not found");
      return;
    }
    await triggerAnalysis(collectionName, id);
  };

  const triggerSort = (_sortBy: "name" | "total") => {
    if (_sortBy === "name") {
      if (sortBy === "name") {
        setSortASC((prev) => !prev);
      } else {
        setSortBy("name");
        setSortASC(true);
      }
    } else {
      if (sortBy === "total") {
        setSortASC((prev) => !prev);
      } else {
        setSortBy("total");
        setSortASC(true);
      }
    }
  };

  const sortCollections = (collections: Collection[]) => {
    return collections.sort((a, b) => {
      let comparison = 0;

      if (sortBy === "name") {
        comparison = a.name.localeCompare(b.name);
      } else {
        comparison = a.total - b.total;
      }

      return sortASC ? comparison : -comparison;
    });
  };

  const handleDeleteAllCollectionMetadata = async () => {
    // Guests read the showcase tenant — they must not clear its registry.
    if (isGuest) {
      showErrorToast(t("guest.title"), t("guest.signInModifyCollections"));
      return;
    }
    const response = await deleteAllCollectionMetadata(id ?? "");
    if (response.error) {
      showErrorToast("Error deleting all collection metadata", response.error);
    }
    fetchCollections();
  };

  return (
    <div className="flex w-full flex-col gap-2 min-h-0 items-center justify-start h-full fade-in">
      {/* Title, and the page's one primary action. The Enviria layout has no
          data sub-menu, so the dashboard carries the door to the import page —
          and a door has to be readable: an icon among the utility squares
          below reads as another refresh. The classic layout keeps its own
          sidebar row and must not grow a second one. A guest gets neither: the
          import page is frozen for them behind the read-only curtain. */}
      <div className="flex mb-2 w-full md:w-[60vw] lg:w-[40vw] items-center justify-between gap-4">
        <p className="text-lg text-primary">{t("data.dataDashboard")}</p>
        {isEnviria && !isGuest && (
          <Button variant="accept" onClick={() => changePage("import", {}, true)}>
            <TbDatabaseImport size={16} />
            {t("data.importData")}
          </Button>
        )}
      </div>
      <div className="flex flex-col w-full md:w-[60vw] lg:w-[40vw] gap-6 h-full">
        {/* KPI */}
        <div className="flex flex-col gap-2 w-full rounded-md">
          <div className="flex flex-row gap-2 w-full">
            <DataKPI
              loading={loadingCollections}
              value={processedCollections}
              label={t("data.dataSources")}
              icon={<LuDatabase size={20} />}
              color="accent"
              lines={false}
            />
            <DataKPI
              loading={loadingCollections}
              value={processedObjects}
              label={t("data.dataObjects")}
              icon={<RiFilePaperLine size={20} />}
              color="highlight"
              lines={false}
            />
          </div>
          {unprocessedCollections > 0 && (
            <div className="flex flex-row gap-2 w-full">
              <DataKPI
                loading={loadingCollections}
                value={unprocessedCollections}
                label={t("data.unknownSources")}
                icon={<LuDatabase size={20} />}
                color="muted"
                lines={true}
              />
              <DataKPI
                loading={loadingCollections}
                value={unprocessedObjects}
                label={t("data.unknownObjects")}
                icon={<RiFilePaperLine size={20} />}
                color="muted"
                lines={true}
              />
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 w-full flex-1 min-h-0 mb-16 overflow-y-auto">
          {loadingCollections ? (
            <div className="flex flex-col items-center justify-center gap-4 py-12 fade-in">
              <LoadingIndicator label={t("data.loadingCollections")} />
            </div>
          ) : (
            <div className="flex flex-col gap-3 flex-1 min-h-0">
              {/* Control Bar */}
              <div className="flex w-full items-center justify-between">
                <p className="text-primary text-sm">{t("data.collections")}</p>
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2, duration: 0.3, type: "tween", stiffness: 250 }}
                  className="flex flex-row gap-2 items-center px-1"
                >
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          onClick={() => fetchCollections()}
                          className={`border border-accent text-accent bg-accent/10 w-10 h-10`}
                        >
                          <IoIosRefresh size={16} />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>{t("data.refreshCollections")}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          onClick={() => triggerSort("name")}
                          className={`border w-10 h-10 ${sortBy === "name" ? "border-primary/80 bg-primary/10 text-primary" : "border-transparent text-secondary"}`}
                        >
                          {sortBy === "name" && sortASC ? (
                            <FaSortAlphaDown size={16} />
                          ) : (
                            <FaSortAlphaUp size={16} />
                          )}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>
                          {t("data.sortByName")}{" "}
                          {sortBy === "name" ? (sortASC ? "(A-Z)" : "(Z-A)") : ""}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          onClick={() => triggerSort("total")}
                          className={`border w-10 h-10 ${sortBy === "total" ? "border-primary/80 bg-primary/10 text-primary" : "border-transparent text-secondary"}`}
                        >
                          {sortBy === "total" && sortASC ? (
                            <FaSortNumericDown size={16} />
                          ) : (
                            <FaSortNumericUp size={16} />
                          )}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>
                          {t("data.sortByTotal")}{" "}
                          {sortBy === "total"
                            ? sortASC
                              ? t("data.sortLowHigh")
                              : t("data.sortHighLow")
                            : ""}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <DeleteButton
                          variant="ghost"
                          onClick={handleDeleteAllCollectionMetadata}
                          classNameDefault={`border border-error text-error w-10 h-10`}
                          classNameConfirm={`border border-error text-error`}
                          icon={<IoTrash size={16} />}
                          confirmText={t("data.clearAllMetadataConfirm")}
                        />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>{t("data.clearAllMetadata")}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </motion.div>
              </div>

              {/* Available Sources Section */}
              <div className="flex flex-col">
                <div className="flex w-full items-center justify-between mb-2">
                  <div
                    className="flex items-center gap-2 cursor-pointer hover:text-primary"
                    onClick={() => setCollapsedAvailableSources((prev) => !prev)}
                  >
                    <p
                      className={`${collapsedAvailableSources ? "text-secondary" : "text-primary"} text-sm font-medium`}
                    >
                      {t("data.availableSources")} ({processedCollections})
                    </p>
                    {collapsedAvailableSources ? (
                      <IoChevronDown size={16} className="text-secondary" />
                    ) : (
                      <IoChevronUp size={16} className="text-primary" />
                    )}
                  </div>
                </div>

                {processedCollections === 0 && !collapsedAvailableSources && (
                  <motion.div
                    className="mb-2"
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.2, duration: 0.3, type: "spring", stiffness: 150 }}
                  >
                    <Notice tone="warning" icon={<IoWarningOutline size={20} />}>
                      {t("data.noSourcesWarning")}
                    </Notice>
                  </motion.div>
                )}

                {!collapsedAvailableSources && (
                  <div className="overflow-y-auto rounded-lg border border-border/50 max-h-[30rem] mb-3">
                    <div className="flex flex-col gap-1 p-2">
                      {collections &&
                        !loadingCollections &&
                        sortCollections(collections.filter((c) => c.processed)).map(
                          (collection) => (
                            <DashboardButton
                              key={collection.name}
                              collection={collection}
                              selectCollection={selectCollection}
                              triggerAnalysis={handleTriggerAnalysis}
                              user_id={id ?? ""}
                              currentToasts={currentToasts}
                              unprocessed={!collection.processed}
                              deleteCollection={deleteCollection}
                            />
                          ),
                        )}
                      {processedCollections === 0 && (
                        <div className="flex items-center justify-center h-32 text-secondary text-sm">
                          {t("data.noAvailableSources")}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Analyzable Sources Section */}
              <div className="flex flex-col">
                <div className="flex w-full items-center justify-between mb-2">
                  <div
                    className="flex items-center gap-2 cursor-pointer hover:text-primary"
                    onClick={() => setCollapsedUnknownSources((prev) => !prev)}
                  >
                    <p
                      className={`${collapsedUnknownSources ? "text-secondary" : "text-primary"} text-sm font-medium`}
                    >
                      {t("data.analyzableSources")} ({unprocessedCollections})
                    </p>
                    {collapsedUnknownSources ? (
                      <IoChevronDown size={16} className="text-secondary" />
                    ) : (
                      <IoChevronUp size={16} className="text-primary" />
                    )}
                  </div>
                </div>

                {!collapsedUnknownSources && (
                  <div className="overflow-y-auto rounded-lg border border-border/50 max-h-[30rem] mb-16">
                    <div className="flex flex-col gap-1 p-2">
                      {collections &&
                        !loadingCollections &&
                        sortCollections(collections.filter((c) => !c.processed)).map(
                          (collection) => (
                            <DashboardButton
                              key={collection.name}
                              collection={collection}
                              selectCollection={selectCollection}
                              triggerAnalysis={handleTriggerAnalysis}
                              user_id={id ?? ""}
                              currentToasts={currentToasts}
                              unprocessed={!collection.processed}
                              deleteCollection={deleteCollection}
                            />
                          ),
                        )}
                      {unprocessedCollections === 0 && (
                        <div className="flex items-center justify-center h-32 text-secondary text-sm">
                          {t("data.noAnalyzableSources")}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
