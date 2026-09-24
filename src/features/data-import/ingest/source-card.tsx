"use client";
import type React from "react";

import { IoCloudUploadOutline } from "react-icons/io5";
import { MdClose } from "react-icons/md";

import { Button } from "@/components/ui/button";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { useLocalization } from "@/contexts/localization-context";
import { cn } from "@/lib/utils";
import { ACCEPT_LABEL, ACCEPTED } from "./data/ingest-config";

/**
 * Step 01: the drop zone, the file picker behind it, and the list of what is
 * queued — one row per file with its size and a remove button.
 *
 * The accepted types live next to the MIME table that has to agree with them, so
 * the attribute and the label cannot drift apart.
 */
export function SourceCard({
  files,
  isDragging,
  setIsDragging,
  onDrop,
  onPickFiles,
  onRemove,
  fileInputRef,
}: {
  files: File[];
  isDragging: boolean;
  setIsDragging: (dragging: boolean) => void;
  onDrop: (event: React.DragEvent) => void;
  onPickFiles: (files: File[]) => void;
  onRemove: (name: string) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const { t } = useLocalization();

  return (
    <Panel>
      <PanelHeader eyebrow={t("data.ingest.stepSource")} title={t("data.ingest.uploadFiles")} />

      <PanelBody>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed py-6 transition-colors",
            isDragging ? "border-highlight bg-highlight/5" : "border-border hover:border-secondary",
          )}
        >
          <IoCloudUploadOutline size={24} className="text-secondary" />
          <span className="text-center text-xs text-secondary">{t("data.ingest.clickOrDrop")}</span>
          <span className="text-xs text-secondary opacity-50">{ACCEPT_LABEL}</span>
          <input
            ref={fileInputRef}
            type="file"
            hidden
            multiple
            accept={ACCEPTED}
            onChange={(e) => e.target.files && onPickFiles(Array.from(e.target.files))}
          />
        </div>

        {files.length > 0 && (
          <div className="flex max-h-36 flex-col gap-1 overflow-y-auto">
            {files.map((f) => (
              <div
                key={f.name}
                className="flex items-center gap-2 rounded border border-border/50 bg-background_alt/40 px-2.5 py-1.5 text-xs"
              >
                <span className="flex-1 truncate text-secondary">{f.name}</span>
                <span className="shrink-0 text-secondary opacity-50">
                  {(f.size / 1024).toFixed(0)} KB
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="ml-1 h-6 w-6 shrink-0 text-secondary"
                  aria-label={t("data.ingest.removeFile")}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(f.name);
                  }}
                >
                  <MdClose size={12} />
                </Button>
              </div>
            ))}
          </div>
        )}
      </PanelBody>
    </Panel>
  );
}
