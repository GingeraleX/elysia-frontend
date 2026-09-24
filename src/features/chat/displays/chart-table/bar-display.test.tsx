/**
 * bar-display.test.tsx — the chart card a reader is shown.
 *
 * The card is drawn by the frontend, so its own words — the title it falls
 * back to, the counters under the picture — are the frontend's to say, and it
 * says them in the reader's language. The sentence under the title is the
 * backend's, persisted with the turn, and arrives in the payload as it was
 * written.
 *
 * These render the real component through the real LocalizationProvider, so
 * what is asserted is what a reader sees: an English card for an English
 * reader, an Italian one for an Italian reader.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { LocalizationProvider } from "@/contexts/localization-context";
import type { SupportedLocale } from "@/contexts/localization-context";
import type { ResultPayload } from "@/domain/chat";
import BarDisplay from "./bar-display";

const chart = (overrides: { title?: string; description?: string } = {}) => ({
  title: overrides.title ?? "grafico dei preventivi",
  description: overrides.description ?? "amount_total per name da Preventivi",
  x_axis_label: "name",
  y_axis_label: "amount_total",
  data: {
    x_labels: ["PREV-2024-001", "PREV-2024-002"],
    y_values: { amount_total: [1500, 800] },
  },
});

const payload = (overrides: { title?: string; description?: string } = {}) =>
  ({
    type: "bar_chart",
    objects: [chart(overrides)],
    metadata: {
      collection_name: "Preventivi",
      query_text: "grafico dei preventivi",
      return_type: "visualization",
      output_type: "chart",
    },
  }) as unknown as ResultPayload;

function markup(result: ResultPayload, locale: SupportedLocale = "it"): string {
  return renderToStaticMarkup(
    <LocalizationProvider initialLocale={locale}>
      <BarDisplay result={result} />
    </LocalizationProvider>,
  );
}

describe("the chart card's own words", () => {
  it("counts in the reader's language", () => {
    const html = markup(payload());

    expect(html).toContain("Punti dati: 2");
    expect(html).toContain("Serie: 1");
    expect(html).not.toContain("Data Points");
  });

  it("counts in English for an English reader", () => {
    const html = markup(payload(), "en");

    expect(html).toContain("Data Points: 2");
    expect(html).toContain("Series: 1");
  });

  it("names the chart in the reader's language when it has no title", () => {
    const html = markup(payload({ title: "" }));

    expect(html).toContain("Grafico a barre");
    expect(html).not.toContain("Bar Chart");
  });

  it("shows the sentence the backend wrote, as it was written", () => {
    const html = markup(payload());

    expect(html).toContain("amount_total per name da Preventivi");
  });
});
