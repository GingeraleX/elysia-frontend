/**
 * The pipeline trace: one line per websocket frame.
 *
 * A run sends a frame for every page analysis, every parsed file and every
 * stored record — hundreds for a large document. The trace exists because when
 * an import ends with "0 records" the useful question is "what did the backend
 * actually send", and the answer has to be readable without DevTools.
 *
 * The formatting lives here rather than in the card so the summary strings and
 * the four counters are assertable: the card is a table, and a table is not
 * where you want the only copy of a parsing rule.
 */

import { type PipelineLog } from "../types";

/** Two-digit, 24-hour, with milliseconds — sorts and reads as a log line. */
export function traceTimestamp(now: Date): string {
  const clock = now.toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  return `${clock}.${now.getMilliseconds().toString().padStart(3, "0")}`;
}

/**
 * One trace line for a frame.
 *
 * Every branch is a summary of something an operator cannot otherwise see: the
 * record frame carries only a length (the content is too big for the panel), the
 * ingestion frame carries the file and the count, and an unrecognised type is
 * truncated JSON rather than dropped — an unknown frame is exactly the thing
 * worth looking at.
 */
export function traceEntry(msg: Record<string, unknown>, now: Date): PipelineLog {
  const ts = traceTimestamp(now);
  const type = typeof msg.type === "string" ? msg.type : "?";

  let summary: string;
  if (type === "progress") {
    summary = `${msg.percent ?? 0}% — ${msg.label ?? ""}`;
  } else if (type === "record") {
    const data = msg.data as Record<string, unknown> | undefined;
    summary = `cat=${data?.category ?? "?"} content_len=${String(data?.content ?? "").length}`;
  } else if (type === "extraction_warning") {
    summary = String(msg.message ?? "");
  } else if (type === "ingestion_progress") {
    const count = msg.count != null ? ` (${msg.count} rec)` : "";
    summary = `${msg.file ?? ""} → ${msg.step ?? ""}${count}`;
  } else if (type === "error") {
    summary = String(msg.message ?? "");
  } else if (type === "done") {
    summary = `total=${msg.total} duration=${msg.duration_s}s`;
  } else {
    summary = JSON.stringify(msg).slice(0, 100);
  }

  return { ts, type, summary, raw: JSON.stringify(msg, null, 2) };
}

/** The line the copy button writes out, and the line the console gets. */
export function formatTraceLine(log: PipelineLog): string {
  return `[${log.ts}] ${log.type.toUpperCase().padEnd(20)} │ ${log.summary}`;
}

/** The counters above the trace table. A dash means "not known yet". */
export interface TraceCounters {
  /** Files sent, known only once the socket opened. */
  filesSent: string;
  /** Record frames seen, or a dash when there are none. */
  records: string;
  /** The `total` on the done frame, or a dash before it arrives. */
  stored: string;
  /** Seconds on the done frame, or null when the run has not finished. */
  duration: string | null;
}

/**
 * Read the four counters off the log.
 *
 * They are derived from the frames rather than from the run state on purpose: the
 * panel's job is to show what the socket said, so a run whose state says "42
 * records" but whose frames never carried a done line must not claim 42 here.
 */
export function traceCounters(
  logs: readonly PipelineLog[],
  fileCount: number,
  warningCount: number,
): TraceCounters & { warnings: string } {
  const done = logs.find((log) => log.type === "done");
  const storedCount = done?.summary.match(/total=(\d+)/)?.[1];
  const elapsedSeconds = done?.summary.match(/duration=([\d.]+)s/)?.[1];
  const records = logs.filter((log) => log.type === "record").length;

  return {
    filesSent: logs.some((log) => log.type === "ws_open") ? String(fileCount) : "—",
    records: records ? String(records) : "—",
    stored: storedCount ?? (done ? "?" : "—"),
    duration: elapsedSeconds === undefined ? (done ? "?" : null) : `${elapsedSeconds}s`,
    warnings: warningCount ? String(warningCount) : "0",
  };
}
