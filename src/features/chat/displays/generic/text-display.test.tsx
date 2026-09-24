/**
 * text-display.test.tsx — the display payloads the answer carries.
 *
 * A model that writes a ```display_payload``` block into its answer has chosen
 * how the records are shown: a product, a document, a ticket. The answer is
 * the only place such a block can arrive, so the renderer that reads it is the
 * one that has to honour the choice.
 *
 * It used to honour only the shapes that have no card of their own: everything
 * else was flattened into a table of key/value cells. So a product and a
 * document — two different cards, two different readings — arrived as the same
 * grey table, and the reader was told "here are your records" instead of being
 * shown the thing they asked about.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import TextDisplay from "./text-display";
import RenderDisplay from "../../render-display";
import type { ResultPayload } from "@/domain/chat";

const render = (text: string) => renderToStaticMarkup(<TextDisplay payload={[{ text }]} />);

/** The answer text with a display payload block in it. */
const answer = (payload: unknown) =>
  `Ecco cosa ho trovato.\n\n\`\`\`display_payload\n${JSON.stringify(payload)}\n\`\`\``;

describe("TextDisplay — a display payload in the answer", () => {
  it("shows a product payload as the product card", () => {
    const html = render(
      answer({
        type: "ecommerce",
        objects: [
          {
            name: "Enviria",
            brand: "Arcanode",
            description: "Private, Local-First AI for Teams",
            image: "https://placehold.co/400x400/2e2e2e/a7a5a5/png?text=Enviria",
            tags: ["AI", "RAG", "Local-First"],
            _REF_ID: "ref_10",
          },
        ],
      }),
    );

    expect(html).toContain('src="https://placehold.co/400x400/2e2e2e/a7a5a5/png?text=Enviria"');
    expect(html).toContain("Enviria");
    // A product is a card, not a table of columns.
    expect(html).not.toContain("<table");
  });

  it("shows a document payload as the document card", () => {
    const html = render(
      answer({
        type: "document",
        objects: [
          {
            title: "Che cos'è Enviria in una paginetta",
            author: "Arcanode",
            date: "2026-10-26",
            category: "Documentation",
            collection_name: "Service Catalog",
            chunk_spans: [],
            _REF_ID: "ref_2",
          },
        ],
      }),
    );

    expect(html).toContain("Che cos&#x27;è Enviria in una paginetta");
    expect(html).toContain("Service Catalog");
    expect(html).not.toContain("<table");
  });

  it("shows a ticket payload as the ticket card", () => {
    const html = render(
      answer({
        type: "ticket",
        objects: [
          {
            title: "The export times out",
            content: "It times out on every large collection.",
            status: "open",
            priority: "High",
            author: "Ada",
            created_at: "2026-10-26",
            updated_at: "2026-10-27",
            comments: 3,
            tags: ["bug"],
            _REF_ID: "ref_3",
          },
        ],
      }),
    );

    expect(html).toContain("The export times out");
    expect(html).not.toContain("<table");
  });

  it("shows a conversation payload as the thread card", () => {
    const html = render(
      answer({
        type: "conversation",
        objects: [
          {
            conversation_id: "22",
            messages: [
              {
                author: "Alice",
                content: "Hello",
                timestamp: "2026-10-26T09:00:00Z",
                relevant: false,
              },
              { author: "Bob", content: "Hi", timestamp: "2026-10-26T09:01:00Z", relevant: true },
            ],
            _REF_ID: "ref_4",
          },
        ],
      }),
    );

    // The thread card is the conversation: who took part in it, and the line
    // that answered.
    expect(html).toContain("Alice, Bob");
    expect(html).toContain("Hello");
    expect(html).not.toContain("<table");
  });

  it("shows a message payload as the message card", () => {
    const html = render(
      answer({
        type: "message",
        objects: [
          {
            author: "Alice",
            content: "Message body",
            timestamp: "2026-10-26T09:00:00Z",
            relevant: false,
            conversation_id: 0,
            _REF_ID: "ref_5",
          },
        ],
      }),
    );

    expect(html).toContain("Message body");
    expect(html).not.toContain("<table");
  });

  it("keeps a table payload as a table", () => {
    const html = render(
      answer({
        type: "table",
        objects: [{ field1: "value", field2: "other" }],
      }),
    );

    expect(html).toContain("<table");
  });

  it("shows a bar chart payload as the chart", () => {
    const html = render(
      answer({
        type: "bar_chart",
        objects: [
          {
            title: "Top 10 Hottest Weather Records",
            description: "Bar chart of the hottest records.",
            x_axis_label: "Date",
            y_axis_label: "Temperature",
            data: { x_labels: ["2015-08-12"], y_values: { Temperature: [30] } },
          },
        ],
      }),
    );

    expect(html).toContain("Top 10 Hottest Weather Records");
    expect(html).not.toContain("<table");
  });

  it("shows a scatter or line chart payload as the chart", () => {
    const html = render(
      answer({
        type: "scatter_or_line_chart",
        objects: [
          {
            title: "Temperature vs Apparent Temperature",
            description: "Scatter plot of the two temperatures.",
            x_axis_label: "Temperature",
            y_axis_label: "Apparent Temperature",
            data: {
              x_axis: [{ value: 14, label: null }],
              y_axis: [
                { label: "Apparent", kind: "scatter", data_points: [{ value: 15, label: null }] },
              ],
              normalize_y_axis: false,
            },
          },
        ],
      }),
    );

    expect(html).toContain("Temperature vs Apparent Temperature");
    expect(html).not.toContain("<table");
  });

  it("shows a histogram payload as the chart", () => {
    const html = render(
      answer({
        type: "histogram_chart",
        objects: [
          {
            title: "Wind Speed Distribution",
            description: "Distribution of the wind speeds.",
            data: { "Wind Speed (km/h)": { distribution: [2.7, 4.1] } },
          },
        ],
      }),
    );

    expect(html).toContain("Wind Speed Distribution");
    expect(html).not.toContain("<table");
  });

  it("shows an aggregation payload as the aggregation a result frame would render", () => {
    const payload: ResultPayload = {
      type: "aggregation",
      metadata: null,
      code: null,
      objects: [
        {
          num_items: 19291,
          collections: [
            {
              Weather: {
                temperature_C: {
                  type: "number",
                  values: [{ value: 37.19, field: null, aggregation: "maximum" }],
                },
              },
            },
          ],
        },
      ],
    };

    // The aggregation display fills its tables in an effect, so what the
    // server sends is an empty container. The choice is still checkable: the
    // inline path has to pick the same component the frame path picks, and
    // that is the component the reader gets once the effect has run.
    const frameHtml = renderToStaticMarkup(
      <RenderDisplay
        payload={payload}
        index={0}
        messageId="frame"
        handleResultPayloadChange={() => {}}
      />,
    );

    expect(render(answer(payload))).toContain(frameHtml);
  });

  it("takes the payload out of the answer text", () => {
    const html = render(answer({ type: "ecommerce", objects: [{ name: "Enviria" }] }));

    expect(html).toContain("Ecco cosa ho trovato");
    expect(html).not.toContain("display_payload");
    expect(html).not.toContain("_REF_ID");
  });

  it("leaves a payload it cannot read as the text it was", () => {
    const text = "Ecco cosa ho trovato.\n\n```display_payload\n{not json}\n```";
    const html = render(text);

    expect(html).toContain("not json");
  });
});

describe("TextDisplay — the documents of several collections", () => {
  const documentFence = (collection: string, title: string) => ({
    type: "document",
    metadata: { collection_name: collection },
    objects: [{ title, collection_name: collection, chunk_spans: [] }],
  });

  it("shows the collections behind one tab strip, one collection at a time", () => {
    const html = render(
      [
        answer(documentFence("notes", "A note")),
        answer(documentFence("invoices", "An invoice")),
      ].join("\n\n"),
    );

    // Both collections are named: they are the tabs the reader switches between.
    expect(html).toContain("notes");
    expect(html).toContain("invoices");
    // Only the tab that is open has its cards on the page.
    expect(html).toContain("A note");
    expect(html).not.toContain("An invoice");
  });

  it("keeps a table of another source as its own card", () => {
    const html = render(
      [
        answer(documentFence("notes", "A note")),
        answer(documentFence("invoices", "An invoice")),
        answer({ type: "table", objects: [{ field1: "value" }] }),
      ].join("\n\n"),
    );

    expect(html).toContain("<table");
    expect(html).toContain("notes");
    expect(html).toContain("invoices");
  });
});
