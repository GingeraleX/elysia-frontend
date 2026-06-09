"use client";
import type React from "react";

import { SettingCard, SettingGroup } from "../../configuration/setting-components";
import { useLocalization } from "../../../contexts/localization-context";
import { IoCloudUploadOutline } from "react-icons/io5";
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
    <>
      {/* 01 / Source */}
      <SettingCard>
        <SettingGroup>
          <div>
            <p className="text-secondary text-xs font-bold uppercase tracking-widest">
              {t("data.ingest.stepSource")}
            </p>
            <p className="text-primary text-base mt-0.5">{t("data.ingest.uploadFiles")}</p>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={onDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed py-6 cursor-pointer transition-all
          ${isDragging ? "border-highlight bg-highlight/5" : "border-foreground hover:border-secondary"}`}
          >
            <IoCloudUploadOutline size={24} className="text-secondary" />
            <span className="text-xs text-secondary text-center">
              {t("data.ingest.clickOrDrop")}
            </span>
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
            <div className="flex flex-col gap-1 max-h-36 overflow-y-auto">
              {files.map((f) => (
                <div
                  key={f.name}
                  className="flex items-center gap-2 text-xs border border-foreground rounded px-2.5 py-1.5 bg-background"
                >
                  <span className="truncate text-secondary flex-1">{f.name}</span>
                  <span className="text-secondary opacity-50 shrink-0">
                    {(f.size / 1024).toFixed(0)} KB
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(f.name);
                    }}
                    className="text-secondary opacity-40 hover:opacity-100 transition-opacity shrink-0 ml-1"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </SettingGroup>
      </SettingCard>
    </>
  );
}
