"use client";

import { useLocalization } from "../../../contexts/localization-context";
import { ProgressBar } from "./progress-bar";
import { ResultCard } from "./result-card";
import { type FileProgress } from "./types";
import { type StackMode } from "@/lib/api/mode-toggle";
import { toFriendlyError } from "./data/friendly-error";

/**
 * Everything that changes while a run is open: the progress bar, the abort
 * button, one row per file as it is parsed, the friendly error, the
 * extraction warnings, and the result card.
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
        <button
          onClick={onAbort}
          className="w-full py-1.5 text-xs font-medium rounded-md border border-error/60 text-error hover:bg-error/10 transition-all"
        >
          {t("data.ingest.stopIngestion")}
        </button>
      )}

      {/* Per-file extraction status rows */}
      {running && fileProgress.size > 0 && (
        <div className="flex flex-col gap-0.5 mt-1">
          {Array.from(fileProgress.entries()).map(([filename, fp]) => {
            const shortName = filename.length > 40 ? `…${filename.slice(-37)}` : filename;
            const isDone = fp.step === "parsed" || fp.step === "stored";
            const icon = fp.step === "extracting" ? "⏳" : fp.count === 0 ? "⚠️" : "✓";
            const countLabel =
              fp.step === "parsed" && fp.count !== undefined
                ? ` · ${fp.count} record${fp.count === 1 ? "" : "s"}`
                : "";
            return (
              <div
                key={filename}
                className={`flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded ${isDone ? "text-secondary" : "text-secondary/70"}`}
              >
                <span className="shrink-0">{icon}</span>
                <span className="truncate">{shortName}</span>
                <span className="shrink-0 opacity-60">{countLabel}</span>
              </div>
            );
          })}
        </div>
      )}

      {error && (
        <div className="flex flex-col gap-1 border border-foreground rounded px-3 py-2.5">
          <p className="text-xs font-semibold text-primary">{t("data.ingest.somethingWrong")}</p>
          <p className="text-xs text-secondary">{toFriendlyError(error, mode, stackMode)}</p>
        </div>
      )}

      {/* Extraction warnings */}
      {warnings.length > 0 && (
        <div className="flex flex-col gap-1 border border-amber-500/30 rounded px-3 py-2.5 bg-amber-500/5">
          <p className="text-[11px] font-semibold text-amber-400/80 uppercase tracking-wide">
            {t("data.ingest.extractionWarnings")}
          </p>
          {warnings.map((w, i) => (
            <p key={i} className="text-[11px] text-amber-300/70 leading-snug">
              {w}
            </p>
          ))}
        </div>
      )}

      {result && (
        <ResultCard
          total={result.total}
          duration={result.duration}
          collectionName={collectionName}
          onClose={onReset}
          t={t}
        />
      )}

      {(hasFiles || error) && !running && !result && (
        <button
          onClick={onReset}
          className="text-xs text-secondary opacity-50 hover:opacity-100 transition-opacity underline text-left"
        >
          {t("data.ingest.reset")}
        </button>
      )}
    </>
  );
}
