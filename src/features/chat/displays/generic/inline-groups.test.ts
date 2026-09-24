/**
 * inline-groups.test.ts — how the displays an answer carries are grouped.
 *
 * A turn that gathers from several collections writes one display per
 * collection, and each of them used to render as its own list: three lists,
 * three pagination controls, one answer. The grouping is what puts the
 * collections behind one tab strip.
 */

import { describe, expect, it } from "bun:test";
import { groupInlinePayloads } from "./inline-groups";
import type { ResultPayload } from "@/domain/chat";

const document = (collection: string, title: string): ResultPayload => ({
  type: "document",
  metadata: { collection_name: collection },
  code: null,
  objects: [
    {
      title,
      author: "Ada",
      date: "2026-01-01",
      category: "docs",
      collection_name: collection,
      chunk_spans: [],
    },
  ],
});

const table = (): ResultPayload => ({
  type: "table",
  metadata: { collection_name: "crm.lead" },
  code: null,
  objects: [{ field1: "value" }],
});

describe("groupInlinePayloads", () => {
  it("puts the documents of several collections in one group", () => {
    const groups = groupInlinePayloads([
      document("notes", "A note"),
      document("invoices", "An invoice"),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.kind).toBe("collections");
  });

  it("keeps one collection's documents as a single card", () => {
    const groups = groupInlinePayloads([document("notes", "A note")]);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.kind).toBe("single");
  });

  it("keeps a collection that answered twice as one tab", () => {
    const groups = groupInlinePayloads([
      document("notes", "A note"),
      document("notes", "Another note"),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.kind).toBe("single");
    const payload = groups[0]?.kind === "single" ? groups[0].payload : null;
    expect(payload?.objects).toHaveLength(2);
  });

  it("separates two runs of documents by the display between them", () => {
    const groups = groupInlinePayloads([
      document("notes", "A note"),
      document("invoices", "An invoice"),
      table(),
      document("reports", "A report"),
    ]);

    expect(groups.map((group) => group.kind)).toEqual(["collections", "single", "single"]);
  });

  it("leaves a display that is not a document on its own", () => {
    const groups = groupInlinePayloads([table()]);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.kind).toBe("single");
  });
});
