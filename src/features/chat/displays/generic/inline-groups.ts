/**
 * inline-groups.ts — how the displays an answer carries are grouped.
 *
 * A turn that gathers from several collections writes one display per
 * collection, and each of them used to render as its own list: three lists,
 * three pagination controls, one answer. The records a turn gathered are one
 * body of evidence, so the documents are shown one collection at a time — the
 * tabbed display the chat already uses — and every other display keeps the
 * card it always had.
 */

import type { ResultPayload } from "@/domain/chat";
import type { DocumentPayload } from "@/domain/displays";

/** One group of the displays an answer carries. */
export type InlineGroup =
  /** A single display: the card the reader sees. */
  | { kind: "single"; payload: ResultPayload }
  /** The documents of a turn, one payload per collection. */
  | { kind: "collections"; payloads: ResultPayload[] };

/** The collection a display came from, or an empty name when it names none. */
function collectionOf(payload: ResultPayload): string {
  return payload.metadata?.collection_name ?? "";
}

/** The documents a display carries. */
function documentsOf(payload: ResultPayload): DocumentPayload[] {
  return Array.isArray(payload.objects) ? (payload.objects as DocumentPayload[]) : [];
}

/**
 * The documents of a run of displays, one payload per collection.
 *
 * A collection that appears twice in the same run is one tab and not two: the
 * reader asked the question once, and the collection answered once.
 */
function byCollection(payloads: ResultPayload[]): ResultPayload[] {
  const merged = new Map<string, ResultPayload>();
  for (const payload of payloads) {
    const name = collectionOf(payload);
    const existing = merged.get(name);
    if (!existing) {
      merged.set(name, payload);
      continue;
    }
    merged.set(name, {
      ...existing,
      objects: [...documentsOf(existing), ...documentsOf(payload)],
    });
  }
  return [...merged.values()];
}

/**
 * The displays of an answer, grouped the way the reader reads them.
 *
 * The documents of one run are grouped by collection; a run of one collection
 * is a single card, because one collection has nothing to switch between.
 */
export function groupInlinePayloads(payloads: ResultPayload[]): InlineGroup[] {
  const groups: InlineGroup[] = [];
  let run: ResultPayload[] = [];

  const closeRun = () => {
    if (run.length === 0) return;
    const collections = byCollection(run);
    const first = collections[0];
    if (first) {
      groups.push(
        collections.length === 1
          ? { kind: "single", payload: first }
          : { kind: "collections", payloads: collections },
      );
    }
    run = [];
  };

  for (const payload of payloads) {
    if (payload.type === "document") {
      run.push(payload);
      continue;
    }
    closeRun();
    groups.push({ kind: "single", payload });
  }
  closeRun();

  return groups;
}
