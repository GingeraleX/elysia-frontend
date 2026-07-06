"use client";

import { Button } from "@/components/ui/button";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { useLocalization } from "@/contexts/localization-context";
import { formatTraceLine, traceCounters } from "./data/pipeline-trace";
import { type PipelineLog } from "./types";

/**
 * The debug panel: every websocket frame the run saw, colourised by type, with
 * a copy button and the counters an operator actually reads when a run is slow
 * or comes back empty.
 *
 * The table is the only thing here that is a view: the line format and the four
 * counters are parsed from the frames by a module, because "what did the done
 * frame say" is a question with a wrong answer that renders perfectly.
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
  const counters = traceCounters(logs, fileCount, warningCount);

  return (
    <>
      {/* Pipeline Trace debug panel */}
      {logs.length > 0 && (
        <Panel>
          <PanelHeader
            eyebrow={`${logs.length} ${t("data.ingest.events")}`}
            title={t("data.ingest.pipelineTrace")}
          />

          <PanelBody>
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                title={t("data.ingest.copyPlainTextLog")}
                onClick={() => {
                  const text = logs.map(formatTraceLine).join("\n");
                  navigator.clipboard?.writeText(text).catch(() => {});
                }}
              >
                {t("data.ingest.copy")}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onToggleLog()}>
                {showLog ? t("data.ingest.hide") : t("data.ingest.show")}
              </Button>
            </div>

            {showLog && (
              <div className="max-h-64 overflow-y-auto rounded-md border border-border/50 bg-background/60 p-2 font-mono text-[10px] leading-[1.5]">
                {logs.map((log, i) => {
                  const isError = log.type === "error" || log.type === "ws_error";
                  const isWarn = log.type === "extraction_warning";
                  const isDone = log.type === "done";
                  const isRecord = log.type === "record";
                  const isOpen = log.type === "ws_open";
                  const typeColor = isError
                    ? "text-error"
                    : isWarn
                      ? "text-warning"
                      : isDone
                        ? "text-accent"
                        : isRecord
                          ? "text-highlight/70"
                          : isOpen
                            ? "text-accent/70"
                            : "text-secondary/70";
                  return (
                    <div key={i} className="flex gap-2 border-b border-border/40 py-[1px]">
                      <span className="w-24 shrink-0 text-secondary/30">{log.ts}</span>
                      <span className={`w-28 shrink-0 ${typeColor}`}>{log.type.toUpperCase()}</span>
                      <span className="truncate text-primary/70">{log.summary}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quick counters row */}
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-secondary/60">
              <span>
                {t("data.ingest.filesSent")}:{" "}
                <span className="text-secondary">{counters.filesSent}</span>
              </span>
              <span>
                {t("data.ingest.recordsExtractedLabel")}:{" "}
                <span className="text-secondary">{counters.records}</span>
              </span>
              <span>
                {t("data.ingest.storedLabel")}:{" "}
                <span className="text-secondary">{counters.stored}</span>
              </span>
              <span>
                {t("data.ingest.warningsLabel")}:{" "}
                <span className={warningCount > 0 ? "text-warning" : "text-secondary"}>
                  {counters.warnings}
                </span>
              </span>
              {counters.duration !== null && (
                <span>
                  {t("data.ingest.durationLabel")}:{" "}
                  <span className="text-secondary">{counters.duration}</span>
                </span>
              )}
            </div>
          </PanelBody>
        </Panel>
      )}
    </>
  );
}
