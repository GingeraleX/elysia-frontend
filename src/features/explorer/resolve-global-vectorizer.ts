/**
 * Which embedding model the collection is actually using, and how to
 * label the provider for the UI.
 *
 * Three sources are consulted in this exact priority order:
 *
 *   1. `metadata_json.embedder_model`, which ingestion wrote from the
 *      call that actually produced the vectors. Always accurate for
 *      a processed collection and the only source that survives a
 *      schema change; the provider label is derived from the model
 *      name (a substring match, not a table lookup) because the model
 *      id is the durable fact while the provider field in older rows
 *      drifts.
 *   2. `vectorizer.global` from the Weaviate schema, for collections
 *      created before `metadata_json` was persisted.
 *   3. `collectionMetadata.metadata.vectorizer`, the value the
 *      metadata read route already fetched. Kept so a partially-loaded
 *      collection (schema not yet refreshed) still gets a labelling.
 *
 * Anything else returns `null` and the note branch fires, telling the
 * user there is no vectorizer to display.
 */
import type { Vectorizer } from "@/domain/objects";
import type { MetadataPayload } from "@/domain/payloads";

export interface GlobalVectorizer {
  vectorizer: string;
  model: string;
}

interface CollectionWithMetadataJson {
  metadata_json?: string | null;
}

/**
 * Substring → provider-label mapping, walked in order.
 *
 * Kept as an array so adding a family is one row, and the order the
 * ladder reads is not decided by an object key sequence. The last
 * entry is the fallback for local-only families (nomic, mxbai, bge,
 * all-mini) — anything that did not match a cloud label earlier is
 * assumed to be a locally-hosted embedder.
 */
const PROVIDER_LABELS: ReadonlyArray<{
  readonly needles: readonly string[];
  readonly label: string;
}> = [
  { needles: ["gemini"], label: "google" },
  { needles: ["openai", "text-embedding"], label: "openai" },
  { needles: ["cohere"], label: "cohere" },
  { needles: ["nomic", "mxbai", "bge", "all-mini"], label: "local" },
];

/**
 * Derive the provider label from the model name.
 *
 * Any local family that did not match a cloud needle falls through
 * to "local"; that is the deliberate default because a bare model
 * slug (e.g. `Xenova/all-MiniLM-L6-v2`) is by definition served from
 * the local stack.
 */
export function providerLabelFor(model: string): string {
  for (const entry of PROVIDER_LABELS) {
    if (entry.needles.some((needle) => model.includes(needle))) return entry.label;
  }
  return "local";
}

/**
 * Reads the `embedder_model` field out of a collection's
 * `metadata_json`, or null when the JSON is malformed or absent.
 */
export function embedderModelFromMetadata(
  collection: CollectionWithMetadataJson | null,
): string | null {
  if (!collection?.metadata_json) return null;
  try {
    const meta = JSON.parse(collection.metadata_json) as { embedder_model?: unknown };
    return typeof meta.embedder_model === "string" ? meta.embedder_model : null;
  } catch {
    return null;
  }
}

/**
 * Resolves which (provider, model) pair the UI should show for the
 * current collection. Returns null for "no vectorizer known", which
 * is what triggers the note branch.
 */
export function resolveGlobalVectorizer(
  vectorizer: Vectorizer | null,
  metadata: MetadataPayload | null,
  collection: CollectionWithMetadataJson | null,
): GlobalVectorizer | null {
  // Priority 1: metadata_json from the actual ingest call.
  const model = embedderModelFromMetadata(collection);
  if (model) return { vectorizer: providerLabelFor(model), model };

  // Priority 2: the schema's global vectorizer.
  if (vectorizer?.global?.model && vectorizer.global.vectorizer) {
    return { vectorizer: vectorizer.global.vectorizer, model: vectorizer.global.model };
  }

  // Priority 3: the metadata read route's copy of the same info.
  const metaVectorizer = metadata?.metadata?.vectorizer;
  if (metaVectorizer?.vectorizer && metaVectorizer.model) {
    return { vectorizer: metaVectorizer.vectorizer, model: metaVectorizer.model };
  }

  return null;
}
