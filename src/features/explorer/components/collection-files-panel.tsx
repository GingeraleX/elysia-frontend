"use client";

import React, { useContext, useState } from "react";
import { motion } from "framer-motion";
import { LuFile, LuDownload, LuTrash2 } from "react-icons/lu";

import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Separator } from "../../../components/ui/separator";
import { ToastContext } from "../../../contexts/toast-context";
import { Collection } from "@/domain/objects";
import { useLocalization } from "@/contexts/localization-context";
import { downloadFileRecords } from "@/lib/api/download-file-records";
import { deleteFileRecords } from "@/lib/api/delete-file-records";
import { formatIngestDate, parseSourceFiles } from "../collection-files";

interface CollectionFilesPanelProps {
  collection: Collection;
  /** Refreshes the collection list so the file list and record counts update. */
  onDeleted: () => void;
}

/**
 * The "Files" view of the explorer: the source documents a collection was
 * ingested from, each downloadable and deletable.
 *
 * Extracted out of `data-explorer.tsx`, where it lived as an IIFE inside the
 * JSX with its own two state slots and its own toast calls. The god file is
 * now the view switcher and the table view only; this panel owns the list.
 */
const CollectionFilesPanel = ({ collection, onDeleted }: CollectionFilesPanelProps) => {
  const { showErrorToast, showSuccessToast } = useContext(ToastContext);
  const { t } = useLocalization();

  const [deleteConfirm, setDeleteConfirm] = useState<{ filename: string } | null>(null);
  const [deletingFile, setDeletingFile] = useState<string | null>(null);

  const { files: sourceFiles, ingestedAt } = parseSourceFiles(collection.metadata_json);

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
        // fetchCollections updates the context; the useEffect in DataExplorer
        // that watches collections + searchParams re-syncs its local state.
        onDeleted();
      } else {
        showErrorToast(t("data.deleteFailed") || "Delete failed", result.error ?? "Unknown error");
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
              {sourceFiles.length !== 1 ? t("data.files_count_other") : t("data.files_count_one")}
            </Badge>
            {ingestedAt && (
              <span className="text-xs text-secondary">{formatIngestDate(ingestedAt)}</span>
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
                      <span className="text-xs text-destructive">{t("data.delete")}</span>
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
};

export default CollectionFilesPanel;
