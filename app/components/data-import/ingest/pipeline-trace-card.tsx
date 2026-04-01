"use client";

import { SettingCard, SettingGroup } from "../../configuration/setting-components";
import { useLocalization } from "../../contexts/localization-context";
import { type PipelineLog } from "./types";

/**
 * The debug panel: every websocket frame the run saw, colourised by type, with
 * a copy button and the counters an operator actually reads when a run is slow
 * or comes back empty.
 */
export function PipelineTraceCard({
  logs,
  showLog,
  onToggleLog,
  fileCount,
  warningCount,
}: {
  logs: PipelineLog[];
  showLog: boolean;
  onToggleLog: () => void;
  fileCount: number;
  warningCount: number;
}) {
  const { t } = useLocalization();

  return (
    <>
      {/* Pipeline Trace debug panel */}
      {logs.length > 0 && (
        <SettingCard>
          <SettingGroup>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-secondary uppercase tracking-wide">
                  {t("data.ingest.pipelineTrace")}
                </span>
                <span className="text-[10px] text-secondary/50 bg-background_alt px-1.5 py-0.5 rounded">
                  {logs.length} {t("data.ingest.events")}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const text = logs
                      .map((l) => `[${l.ts}] ${l.type.toUpperCase().padEnd(20)} │ ${l.summary}`)
                      .join("\n");
                    navigator.clipboard?.writeText(text).catch(() => {});
                  }}
                  className="text-[10px] text-secondary/60 hover:text-secondary transition-colors"
                  title="Copy plain text log"
                >
                  {t("data.ingest.copy")}
                </button>
                <button
                  onClick={() => onToggleLog()}
                  className="text-[10px] text-secondary/60 hover:text-secondary transition-colors"
                >
                  {showLog ? t("data.ingest.hide") : t("data.ingest.show")}
                </button>
              </div>
            </div>

            {showLog && (
              <div
                className="mt-2 max-h-64 overflow-y-auto rounded border border-foreground bg-black/30 p-2 font-mono"
                style={{ fontSize: "10px", lineHeight: "1.5" }}
              >
                {logs.map((log, i) => {
                  const isError = log.type === "error" || log.type === "ws_error";
                  const isWarn = log.type === "extraction_warning";
                  const isDone = log.type === "done";
                  const isRecord = log.type === "record";
                  const isOpen = log.type === "ws_open";
                  const typeColor = isError
                    ? "text-red-400"
                    : isWarn
                      ? "text-amber-400"
                      : isDone
                        ? "text-emerald-400"
                        : isRecord
                          ? "text-blue-400/70"
                          : isOpen
                            ? "text-emerald-300/70"
                            : "text-secondary/70";
                  return (
                    <div key={i} className="flex gap-2 py-[1px] border-b border-white/5">
                      <span className="text-secondary/30 shrink-0 w-24">{log.ts}</span>
                      <span className={`shrink-0 w-28 ${typeColor}`}>{log.type.toUpperCase()}</span>
                      <span className="text-primary/70 truncate">{log.summary}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quick counters row */}
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-[10px] text-secondary/60">
              <span>
                {t("data.ingest.filesSent")}:{" "}
                <span className="text-secondary">
                  {logs.find((l) => l.type === "ws_open") ? String(fileCount) : "—"}
                </span>
              </span>
              <span>
                {t("data.ingest.recordsExtractedLabel")}:{" "}
                <span className="text-secondary">
                  {logs.filter((l) => l.type === "record").length || "—"}
                </span>
              </span>
              <span>
                {t("data.ingest.storedLabel")}:{" "}
                <span className="text-secondary">
                  {(() => {
                    const done = logs.find((l) => l.type === "done");
                    if (!done) return "—";
                    const m = done.summary.match(/total=(\d+)/);
                    return m ? m[1] : "?";
                  })()}
                </span>
              </span>
              <span>
                {t("data.ingest.warningsLabel")}:{" "}
                <span className={warningCount > 0 ? "text-amber-400" : "text-secondary"}>
                  {warningCount || "0"}
                </span>
              </span>
              {logs.find((l) => l.type === "done") && (
                <span>
                  {t("data.ingest.durationLabel")}:{" "}
                  <span className="text-secondary">
                    {(() => {
                      const done = logs.find((l) => l.type === "done");
                      const m = done?.summary.match(/duration=([\d.]+)s/);
                      return m ? `${m[1]}s` : "?";
                    })()}
                  </span>
                </span>
              )}
            </div>
          </SettingGroup>
        </SettingCard>
      )}
    </>
  );
}
