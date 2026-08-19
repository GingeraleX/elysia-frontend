/**
 * display-blocks.test.ts — reading the display fences out of a streamed answer.
 *
 * The model writes a fenced ```…_payload``` block at the end of its answer to
 * choose how the records are shown. Two moments matter:
 *
 *  - Once the closing fence arrives and the JSON parses, the block becomes a
 *    real display (a product card, a chart, a table).
 *  - While the block is still being typed the closing fence has not arrived.
 *    The half-written JSON must NOT be left in the answer as a code block — a
 *    single unbroken JSON line pushes the whole conversation off the right
 *    edge. Instead it is lifted out and reported as `pending`, so the reader
 *    sees a placeholder shaped like the display that is coming.
 *
 * These are pure-string tests: no React, no DOM, no mocks.
 */

import { describe, expect, it } from "bun:test";
import { extractDisplayBlocks } from "./display-blocks";

/** A complete fenced block: ```<tag>\n<body>\n``` */
const closed = (tag: string, body: string) => "```" + tag + "\n" + body + "\n```";
/** A block still being streamed: the closing fence has not arrived. */
const open = (tag: string, body: string) => "```" + tag + "\n" + body;

const ecommerceJson = JSON.stringify({
  type: "ecommerce",
  objects: [{ name: "Enviria", brand: "Arcanode", _REF_ID: "ref_0" }],
});

describe("extractDisplayBlocks — complete blocks become displays", () => {
  it("reads a display_payload block", () => {
    const { cleanText, payloads, pending } = extractDisplayBlocks(
      `Ecco cosa ho trovato.\n\n${closed("display_payload", ecommerceJson)}`,
    );

    expect(payloads).toHaveLength(1);
    expect(payloads[0]?.type).toBe("ecommerce");
    expect(cleanText).toBe("Ecco cosa ho trovato.");
    expect(pending).toHaveLength(0);
  });

  it("reads a type-named fence the model sometimes emits instead (ecommerce_payload)", () => {
    // The screenshot case: the model tagged the fence ```ecommerce_payload
    // rather than ```display_payload. It is the same payload and must render
    // as the same card, not linger as raw JSON.
    const { cleanText, payloads, pending } = extractDisplayBlocks(
      closed("ecommerce_payload", ecommerceJson),
    );

    expect(payloads).toHaveLength(1);
    expect(payloads[0]?.type).toBe("ecommerce");
    expect(cleanText).toBe("");
    expect(pending).toHaveLength(0);
  });

  it("infers the type from the fence tag when the JSON omits it", () => {
    const { payloads } = extractDisplayBlocks(
      closed("product_payload", JSON.stringify({ objects: [{ name: "X" }] })),
    );

    expect(payloads).toHaveLength(1);
    expect(payloads[0]?.type).toBe("product");
  });

  it("reads a chart_payload bar block", () => {
    const body = JSON.stringify({
      type: "bar_chart",
      title: "Revenue",
      x_labels: ["Jan", "Feb"],
      y_values: { Revenue: [1, 2] },
    });
    const { payloads, pending } = extractDisplayBlocks(closed("chart_payload", body));

    expect(payloads).toHaveLength(1);
    expect(payloads[0]?.type).toBe("bar_chart");
    expect(pending).toHaveLength(0);
  });

  it("reads a chart_payload scatter/line block", () => {
    const body = JSON.stringify({
      type: "scatter_or_line_chart",
      title: "Temp",
      series: [{ label: "Temp", kind: "line", x: ["Jan"], y: [14] }],
    });
    const { payloads } = extractDisplayBlocks(closed("chart_payload", body));

    expect(payloads).toHaveLength(1);
    expect(payloads[0]?.type).toBe("scatter_or_line_chart");
  });

  it("reads a plain json block that is a display payload", () => {
    const { payloads, pending } = extractDisplayBlocks(closed("json", ecommerceJson));

    expect(payloads).toHaveLength(1);
    expect(payloads[0]?.type).toBe("ecommerce");
    expect(pending).toHaveLength(0);
  });

  it("keeps every complete payload, in order", () => {
    const table = JSON.stringify({ type: "table", objects: [{ a: "1" }] });
    const { payloads } = extractDisplayBlocks(
      `${closed("display_payload", ecommerceJson)}\n\n${closed("display_payload", table)}`,
    );

    expect(payloads.map((p) => p.type)).toEqual(["ecommerce", "table"]);
  });

  it("carries metadata and code through on every complete-block path", () => {
    // The plain ```json and chart-fallback paths used to drop these to null.
    // Every path now preserves what the model emitted, so a display rendered
    // from inline text matches the same payload arriving as a result frame.
    const metadata = { title: "Competenze", collection_name: "Analisi_competenze_e_gap" };
    const code = { language: "python", title: "Query", text: "print(1)" };
    const body = JSON.stringify({ type: "table", objects: [{ skill: "Python" }], metadata, code });

    for (const tag of ["display_payload", "json", "table_payload", "chart_payload"]) {
      const { payloads } = extractDisplayBlocks(closed(tag, body));
      expect(payloads).toHaveLength(1);
      expect(payloads[0]?.metadata).toEqual(metadata);
      expect(payloads[0]?.code).toEqual(code);
    }
  });
});

describe("extractDisplayBlocks — a closed block it cannot read stays code", () => {
  it("leaves a malformed display_payload as a json code block, not a pending display", () => {
    const { cleanText, payloads, pending } = extractDisplayBlocks(
      closed("display_payload", "{not json}"),
    );

    expect(payloads).toHaveLength(0);
    expect(pending).toHaveLength(0);
    expect(cleanText).toContain("not json");
    expect(cleanText).toContain("```json");
  });

  it("leaves a genuine code block alone", () => {
    const code = closed("python", 'print("hello")');
    const { cleanText, payloads, pending } = extractDisplayBlocks(code);

    expect(payloads).toHaveLength(0);
    expect(pending).toHaveLength(0);
    expect(cleanText).toContain('print("hello")');
  });

  it("leaves a plain json block that is not a display payload alone", () => {
    const { cleanText, pending } = extractDisplayBlocks(closed("json", '{"foo":1}'));

    expect(pending).toHaveLength(0);
    expect(cleanText).toContain('{"foo":1}');
  });
});

describe("extractDisplayBlocks — an open block is a pending display", () => {
  it("lifts an open display_payload out and reports its type from the body", () => {
    const partial = '{"type":"ecommerce","objects":[{"name":"Env';
    const { cleanText, payloads, pending } = extractDisplayBlocks(
      `Ecco cosa ho trovato.\n\n${open("display_payload", partial)}`,
    );

    expect(payloads).toHaveLength(0);
    expect(pending).toEqual([{ type: "ecommerce" }]);
    // The half-written JSON is gone from the text — nothing left to overflow.
    expect(cleanText).toBe("Ecco cosa ho trovato.");
    expect(cleanText).not.toContain("objects");
  });

  it("reports the type from a type-named fence before any JSON arrives", () => {
    const { cleanText, pending } = extractDisplayBlocks(open("ecommerce_payload", ""));

    expect(pending).toEqual([{ type: "ecommerce" }]);
    expect(cleanText).toBe("");
  });

  it("reports a null type for an open display_payload with no readable type yet", () => {
    const { pending } = extractDisplayBlocks(open("display_payload", "{"));

    expect(pending).toEqual([{ type: null }]);
  });

  it("reports the chart type from an open chart_payload body", () => {
    const { pending } = extractDisplayBlocks(
      open("chart_payload", '{"type":"bar_chart","title":"Rev'),
    );

    expect(pending).toEqual([{ type: "bar_chart" }]);
  });

  it("reports a null type for an open chart_payload with no type yet", () => {
    const { pending } = extractDisplayBlocks(open("chart_payload", ""));

    expect(pending).toEqual([{ type: null }]);
  });

  it("treats an open plain json block as a display only when it opens like one", () => {
    const { pending, cleanText } = extractDisplayBlocks(
      open("json", '{"type":"table","objects":['),
    );

    expect(pending).toEqual([{ type: "table" }]);
    expect(cleanText).toBe("");
  });

  it("does not hijack an open plain json block that is not a display", () => {
    const { pending, cleanText } = extractDisplayBlocks(open("json", '{"foo":1'));

    expect(pending).toHaveLength(0);
    expect(cleanText).toContain('{"foo":1');
  });

  it("does not hijack an open genuine code block", () => {
    const { pending, cleanText } = extractDisplayBlocks(open("python", "print("));

    expect(pending).toHaveLength(0);
    expect(cleanText).toContain("print(");
  });

  it("keeps the prose before the open fence and strips only the fence", () => {
    const { cleanText, pending } = extractDisplayBlocks(
      `Some intro text.\n\n${open("display_payload", '{"type":"document"')}`,
    );

    expect(cleanText).toBe("Some intro text.");
    expect(pending).toEqual([{ type: "document" }]);
  });

  it("keeps a complete code block that precedes an open display fence", () => {
    const code = closed("python", 'print("hi")');
    const { cleanText, pending } = extractDisplayBlocks(
      `${code}\n\n${open("display_payload", '{"type":"ticket"')}`,
    );

    expect(cleanText).toContain('print("hi")');
    expect(cleanText).not.toContain('"type":"ticket"');
    expect(pending).toEqual([{ type: "ticket" }]);
  });

  it("renders a complete payload and reports a still-open one alongside it", () => {
    const { payloads, pending } = extractDisplayBlocks(
      `${closed("display_payload", ecommerceJson)}\n\n${open("chart_payload", '{"type":"bar_chart"')}`,
    );

    expect(payloads.map((p) => p.type)).toEqual(["ecommerce"]);
    expect(pending).toEqual([{ type: "bar_chart" }]);
  });
});

describe("extractDisplayBlocks — text with no fences", () => {
  it("returns the trimmed text and nothing else", () => {
    const { cleanText, payloads, pending } = extractDisplayBlocks("  Just prose.  ");

    expect(cleanText).toBe("Just prose.");
    expect(payloads).toHaveLength(0);
    expect(pending).toHaveLength(0);
  });
});
