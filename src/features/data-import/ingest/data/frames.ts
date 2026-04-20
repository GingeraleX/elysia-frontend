/**
 * What a websocket frame means for the run.
 *
 * The socket carries seven kinds of frame and the page has eight pieces of run
 * state; the mapping between them used to be a chain of `if` statements inside
 * the `onmessage` closure, where the defaults (`percent ?? 0`, `label ??
 * "Processing…"`) could only be exercised by a real import.
 *
 * Each action names the state it changes, so the page's handler stays a switch
 * over setters and this module owns the parsing — including the rule that a
 * `vision` field that is not a boolean leaves the indicator alone rather than
 * turning it off.
 */

/** The run state a frame can change. */
export type FrameAction =
  /** Progress percent and label, plus the vision indicator when the backend says. */
  | { kind: "progress"; percent: number; label: string; vision: boolean | null }
  /** A non-fatal warning: a file produced no records, or a model misrouted. */
  | { kind: "warning"; message: string }
  /** One file reached a new step; `count` is present once it has been parsed. */
  | { kind: "file"; file: string; step: string; count?: number }
  /** A fatal error: the run is over. */
  | { kind: "error"; message: string }
  /** The run finished; `duration` is measured from `startedAt`. */
  | { kind: "done"; total: number; duration: number }
  /** A pong, an ack, or anything this page does not model. */
  | { kind: "ignore" };

/**
 * Decode one frame.
 *
 * `elapsedMs` is the time since the run started: the backend sends a `duration_s`
 * on the done frame, but it measures its own work, so the page reports the wall
 * clock the user waited for instead.
 *
 * Every field is coerced rather than cast. A frame is JSON from a socket, and the
 * `??` defaults that used to guard it did not survive a value of the wrong type —
 * a `percent` of `"42"` would reach `setPercent` and render as `42%` while
 * arithmetic on it produced `NaN`.
 */
export function frameAction(msg: Record<string, unknown>, elapsedMs: number): FrameAction {
  const type = msg.type;

  if (type === "progress") {
    return {
      kind: "progress",
      percent: typeof msg.percent === "number" ? msg.percent : 0,
      label: msg.label == null ? "Processing…" : String(msg.label),
      vision: typeof msg.vision === "boolean" ? msg.vision : null,
    };
  }

  if (type === "extraction_warning") {
    return {
      kind: "warning",
      message: msg.message == null ? "No records extracted from a file" : String(msg.message),
    };
  }

  if (type === "ingestion_progress") {
    const file = typeof msg.file === "string" ? msg.file : "";
    // A frame without a filename cannot be attributed to a row, so it is dropped
    // rather than written under an empty key.
    if (!file) return { kind: "ignore" };
    return {
      kind: "file",
      file,
      step: typeof msg.step === "string" ? msg.step : "extracting",
      count: typeof msg.count === "number" ? msg.count : undefined,
    };
  }

  if (type === "error") {
    return { kind: "error", message: msg.message == null ? "Unknown error" : String(msg.message) };
  }

  if (type === "done") {
    return {
      kind: "done",
      total: typeof msg.total === "number" ? msg.total : 0,
      duration: elapsedMs / 1000,
    };
  }

  return { kind: "ignore" };
}
