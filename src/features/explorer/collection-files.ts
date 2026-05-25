/**
 * The source-file list a collection's metadata_json carries.
 *
 * Extracted from the files view, which used to do this parsing inline in an
 * IIFE inside the JSX and therefore had no unit-reachable surface. A missing
 * or unparsable blob is an empty list rather than a crash, and a missing or
 * unreadable timestamp is an em dash rather than the words "Invalid Date".
 *
 * `source_files` is narrowed rather than asserted: the renderer maps over the
 * list and hands every entry to the delete and download endpoints, so anything
 * that is not an array of strings would either throw in the middle of the
 * explorer or send a non-string filename over the wire.
 */

export interface CollectionFiles {
  files: string[];
  ingestedAt?: string;
}

/**
 * Reads a persisted JSON field as `string[]`, rejecting every other shape.
 *
 * JSON is an untrusted boundary and `JSON.parse` hands back whatever the row
 * says, so this is the one place that decides what a file list is. An array
 * keeps its string entries and drops the rest; anything else is no list.
 */
function readStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string");
}

/** The shape `JSON.parse` may yield for a metadata blob — an object, or not. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads `source_files` / `ingested_at` out of the persisted metadata blob. */
export function parseSourceFiles(metadataJson: string | null | undefined): CollectionFiles {
  // A fresh object each call, as the inline version did: the caller renders
  // from `files`, and a shared empty array would outlive one collection.
  if (!metadataJson) return { files: [], ingestedAt: undefined };
  try {
    const meta: unknown = JSON.parse(metadataJson);
    if (!isRecord(meta)) return { files: [], ingestedAt: undefined };
    return {
      files: readStringList(meta["source_files"]),
      ingestedAt: typeof meta["ingested_at"] === "string" ? meta["ingested_at"] : undefined,
    };
  } catch {
    // A corrupt blob shows no files rather than crashing the explorer.
    return { files: [], ingestedAt: undefined };
  }
}

/**
 * Locale-formatted ingest date.
 *
 * An absent OR an unreadable stamp renders as the same em dash. The old
 * version wrapped the call in a `catch` returning "—", but `new Date("…")`
 * does not throw — it returns an Invalid Date, and `toLocaleDateString()` on
 * that returns the string "Invalid Date". The catch was dead code and the
 * column showed the words, so the invalidity is now tested for directly.
 */
export function formatIngestDate(iso?: string): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString();
}
