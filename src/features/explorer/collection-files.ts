/**
 * The source-file list a collection's metadata_json carries.
 *
 * Extracted from the files view, which used to do this parsing inline in an
 * IIFE inside the JSX and therefore had no unit-reachable surface. Semantics
 * are the ones the inline code had — a missing or unparsable blob is an empty
 * list, and the two fields are taken as declared. Hardening those reads is a
 * separate change with its own proof; `collection-files.test.ts` pins the
 * current behaviour on both sides of that line.
 */

export interface CollectionFiles {
  files: string[];
  ingestedAt?: string;
}

/** Reads `source_files` / `ingested_at` out of the persisted metadata blob. */
export function parseSourceFiles(metadataJson: string | null | undefined): CollectionFiles {
  // A fresh object each call, as the inline version did: the caller renders
  // from `files`, and a shared empty array would outlive one collection.
  if (!metadataJson) return { files: [], ingestedAt: undefined };
  try {
    const meta = JSON.parse(metadataJson);
    return {
      files: (meta?.source_files as string[]) ?? [],
      ingestedAt: meta?.ingested_at as string | undefined,
    };
  } catch {
    // A corrupt blob shows no files rather than crashing the explorer.
    return { files: [], ingestedAt: undefined };
  }
}

/** Locale-formatted ingest date; an absent stamp renders as an em dash. */
export function formatIngestDate(iso?: string): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString();
  } catch {
    return "—";
  }
}
