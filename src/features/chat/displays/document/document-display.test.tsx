/**
 * document-display.test.tsx — the source cards of an answer.
 *
 * A card title is a title of one card in a transcript, not a section of the
 * page. It used to be an `<h1>`, which put it under the tenant's heading
 * scale: a card that asked for `text-sm` rendered at the h1 size (39px at the
 * default 16px body with a 1.25 ratio) and the whole source list looked
 * broken. The heading scale is a default that a component can override, and a
 * card title overrides it by not being a heading at all.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import DocumentDisplay from "./document-display";
import type { DocumentPayload } from "@/domain/displays";

const document = (title: string): DocumentPayload => ({
  title,
  author: "Ada",
  date: "2026-01-01",
  category: "docs",
  chunk_spans: [],
  collection_name: "notes",
});

const render = (titles: string[]) =>
  renderToStaticMarkup(
    <DocumentDisplay payload={titles.map(document)} handleResultPayloadChange={() => {}} />,
  );

describe("DocumentDisplay", () => {
  it("titles each card as a paragraph, so the heading scale cannot reach it", () => {
    const html = render(["A document"]);
    expect(html).not.toContain("<h1");
    expect(html).toContain("<p");
  });

  it("keeps the size the card asks for", () => {
    // `text-sm` is what the card wants; the point of the change is that this
    // class is the one that decides the size.
    expect(render(["A document"])).toContain("text-sm");
  });

  it("titles every card it is given", () => {
    const html = render(["First", "Second"]);
    expect(html).toContain("First");
    expect(html).toContain("Second");
  });

  it("renders nothing for an empty result", () => {
    expect(render([])).toBe("");
  });
});
