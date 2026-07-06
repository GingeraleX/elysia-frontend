"use client";

import { IoAlertCircleOutline, IoWarningOutline } from "react-icons/io5";

import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { StatusDot, type StatusState } from "@/components/ui/status";
import { useLocalization } from "@/contexts/localization-context";
import { type StackMode } from "@/lib/api/mode-toggle";
import { toFriendlyError } from "./data/friendly-error";
import { ProgressBar } from "./progress-bar";
import { ResultNotice } from "./result-notice";
import { type FileProgress } from "./types";

/**
 * Everything that changes while a run is open: the progress bar, the abort
 * button, one row per file as it is parsed, the friendly error, the
 * extraction warnings, and the result notice.
 *
 * The error copy is imported rather than passed in: it depends only on the raw
 * message, the mode and the stack mode, which this component already knows.
 */
export function RunStatus({
  running,
  percent,
  label,
  visionActive,
  fileProgress,
  error,
  mode,
  stackMode,
  warnings,
  result,
  collectionName,
  hasFiles,
  onAbort,
  onReset,
}: {
  running: boolean;
  percent: number;
  label: string;
  visionActive: boolean | null;
  fileProgress: FileProgress;
  error: string | null;
  mode: string;
  stackMode: StackMode;
  warnings: string[];
  result: { total: number; duration: number } | null;
  collectionName: string;
  hasFiles: boolean;
  onAbort: () => void;
  onReset: () => void;
}) {
  const { t } = useLocalization();

  return (
    <>
      {/* Progress + vision indicator */}
      {(running || (percent > 0 && !result && !error)) && (
        <ProgressBar
          percent={percent}
          label={label}
          visionActive={visionActive}
          visionOnLabel={t("data.ingest.visionOn")}
          visionOffLabel={t("data.ingest.visionOff")}
        />
      )}

      {/* Abort button */}
      {running && (
        <Button variant="destructive" className="w-full justify-center" onClick={onAbort}>
          {t("data.ingest.stopIngestion")}
        </Button>
      )}

      {/* Per-file extraction status rows */}
      {running && fileProgress.size > 0 && (
        <div className="mt-1 flex flex-col gap-0.5">
          {Array.from(fileProgress.entries()).map(([filename, fp]) => {
            const shortName = filename.length > 40 ? `…${filename.slice(-37)}` : filename;
            const state: StatusState =
              fp.step === "extracting" ? "loading" : fp.count === 0 ? "warning" : "ready";
            const countLabel =
              fp.step === "parsed" && fp.count !== undefined
                ? ` · ${fp.count} ${
                    fp.count === 1 ? t("data.ingest.record") : t("data.ingest.records")
                  }`
                : "";
            return (
              <div
                key={filename}
                className="flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] text-secondary"
              >
                <StatusDot state={state} />
                <span className="truncate">{shortName}</span>
                <span className="shrink-0 opacity-60">{countLabel}</span>
              </div>
            );
          })}
        </div>
      )}

      {error && (
        <Notice
          tone="error"
          icon={<IoAlertCircleOutline size={14} />}
          title={t("data.ingest.somethingWrong")}
        >
          {toFriendlyError(error, mode, stackMode)}
        </Notice>
      )}

      {/* Extraction warnings */}
      {warnings.length > 0 && (
        <Notice
          tone="warning"
          icon={<IoWarningOutline size={14} />}
          title={t("data.ingest.extractionWarnings")}
        >
          {warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
        </Notice>
      )}

      {result && (
        <ResultNotice
          total={result.total}
          duration={result.duration}
          collectionName={collectionName}
          onClose={onReset}
          t={t}
        />
      )}

      {(hasFiles || error) && !running && !result && (
        <Button variant="ghost" size="sm" className="w-fit px-0" onClick={onReset}>
          {t("data.ingest.reset")}
        </Button>
      )}
    </>
  );
}
