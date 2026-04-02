/**
 * Backend error text, translated for the person who uploaded the file.
 *
 * A failed run surfaces whatever the extraction stack raised — "flash slot not
 * reachable", "quota exceeded for metric", a bare timeout. On the import page
 * that is read by someone who chose a file and pressed a button, so every
 * recognisable failure becomes a sentence that says what to do next, and
 * anything unrecognised is passed through unchanged rather than swallowed.
 */

/** The processing mode: `local` gets the GPU copy, everything else the cloud one. */
export type ErrorMode = string;

/**
 * Map a raw backend error to plain-English copy.
 *
 * Order matters: the specific causes (Big Brain, the OCR slot, a dead Flash
 * slot) share the generic "not reachable / not running / not ready" vocabulary,
 * so they are tested first and the generic rule is the fallthrough before
 * rate limits, context limits and timeouts — which are checked in that order
 * because a quota error can also mention a model.
 */
export function toFriendlyError(raw: string, mode: ErrorMode, stackMode: string): string {
  const lower = raw.toLowerCase();

  // Big Brain not ready
  if (
    lower.includes("big brain") ||
    (stackMode === "big_brain" &&
      (lower.includes("brain") || lower.includes("not ready") || lower.includes("not running")))
  ) {
    return "🧠 Big Brain model is still loading — please wait 1–2 minutes for it to be ready, then try again.";
  }
  // OCR / image reader not running
  if (
    lower.includes("ocr vision") ||
    lower.includes("ocr slot") ||
    lower.includes(":8083") ||
    lower.includes("image reader")
  ) {
    return "📄 The image reader is not running. Switch the stack to Ingestion mode (slider above), wait for it to load, then try again.";
  }
  // Flash not running
  if (lower.includes("flash") && lower.includes("not reachable")) {
    if (stackMode === "big_brain") {
      return "🧠 Big Brain model is still loading — please wait 1–2 minutes, then try again.";
    }
    return "⚡ The processing engine is not running. Switch the stack to Ingestion mode, wait for it to load, then retry.";
  }
  // Generic "model not running / not reachable"
  if (
    lower.includes("not reachable") ||
    lower.includes("not running") ||
    lower.includes("not ready")
  ) {
    return mode === "local"
      ? "The AI model is not ready. Check the stack mode slider and wait for models to finish loading."
      : "Could not reach the AI service. Check your internet connection and API key in Settings.";
  }
  // Rate / quota errors
  if (lower.includes("quota") || lower.includes("rate limit") || lower.includes("429")) {
    return "⏱ API rate limit reached — please wait a few seconds and try again.";
  }
  // Context length
  if (
    lower.includes("context limit") ||
    lower.includes("context length") ||
    lower.includes("too large")
  ) {
    return "📃 The document is too large to process in one go. Try uploading fewer pages at a time.";
  }
  // Timeout
  if (lower.includes("timed out") || lower.includes("timeout")) {
    return "⏳ The model took too long to respond — it may still be loading. Wait a moment and try again.";
  }
  return raw;
}
