/**
 * display-skeleton.test.tsx — the placeholder shown while a display streams.
 *
 * While the model is still typing a display payload the reader sees a skeleton
 * shaped like the display that is coming, not the half-written JSON. These
 * render the real component to static markup through the real LocalizationProvider
 * so the assertions are about what a reader sees: a localized "preparing" caption
 * (a raw `chat.` key path in the output would mean the locale key is missing) and
 * a shape that matches the payload type.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { LocalizationProvider } from "@/contexts/localization-context";
import type { SupportedLocale } from "@/contexts/localization-context";
import DisplaySkeleton from "./display-skeleton";
import type { DisplayType } from "./display-blocks";

function markup(type: DisplayType | null, locale: SupportedLocale = "en"): string {
  return renderToStaticMarkup(
    <LocalizationProvider initialLocale={locale}>
      <DisplaySkeleton type={type} />
    </LocalizationProvider>,
  );
}

describe("DisplaySkeleton — no caption; the status row below owns the text", () => {
  it("renders no preparing caption above the shape", () => {
    const html = markup("ecommerce");

    expect(html).not.toContain("chat.preparingDisplay");
    expect(html).not.toContain("Preparing display");
    expect(html).not.toContain("Preparazione della visualizzazione");
  });

  it("hides the decorative shape from assistive technology", () => {
    expect(markup("product")).toContain('aria-hidden="true"');
  });
});

describe("DisplaySkeleton — the shape follows the payload type", () => {
  it("shows catalogue cards for a product, not a table or a chart", () => {
    const html = markup("ecommerce");

    expect(html).toContain("aspect-square");
    expect(html).toContain("rounded-xl");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("<svg");
  });

  it("shows a grid of cells for a table", () => {
    const html = markup("table");

    expect(html).toContain("grid-cols-4");
    expect(html).not.toContain("<svg");
  });

  it("shows bars for a bar chart", () => {
    const html = markup("bar_chart");

    expect(html).toContain("rounded-t-md");
    expect(html).not.toContain("<svg");
  });

  it("shows a plotted line for a scatter/line chart", () => {
    const html = markup("scatter_or_line_chart");

    expect(html).toContain("<svg");
    expect(html).toContain("polyline");
  });

  it("shows stat tiles for an aggregation", () => {
    expect(markup("aggregation")).toContain("grid-cols-2");
  });

  it("shows alternating bubbles for a conversation", () => {
    expect(markup("conversation")).toContain("self-end");
  });

  it("falls back to a neutral card when the type is not known yet", () => {
    const html = markup(null);

    expect(html).not.toContain("Preparing display");
    expect(html).toContain("rounded-full");
    expect(html).not.toContain("<svg");
  });
});
