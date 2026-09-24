/**
 * placement.test.tsx — which section owns which control.
 *
 * Sidebar width and row spacing are layout concerns; the corner radius shapes
 * components even though it is stored on the layout record. These assertions
 * pin the controls to the sections the editor navigation promises, so a future
 * edit cannot quietly move a slider back (or leave it in two places).
 */

import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { LocalizationProvider } from "@/contexts/localization-context";
import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import { ComponentsSection } from "./components";
import { LayoutSection } from "./layout-section";

const count = (source: string, needle: string): number => source.split(needle).length - 1;

function markup(Section: typeof LayoutSection): string {
  return renderToStaticMarkup(
    <LocalizationProvider initialLocale="en">
      <Section theme={DEFAULT_THEME} updateSection={() => {}} />
    </LocalizationProvider>,
  );
}

describe("the Layout & Spacing section", () => {
  it("owns the sidebar width and row spacing sliders", () => {
    const html = markup(LayoutSection);
    expect(html).toContain("Sidebar Width");
    expect(html).toContain("Sidebar Row Spacing");
    expect(count(html, 'type="range"')).toBe(2);
  });

  it("no longer offers the border radius", () => {
    expect(markup(LayoutSection)).not.toContain("Border Radius");
  });
});

describe("the Components section", () => {
  it("owns the border radius alongside the component shapes", () => {
    const html = markup(ComponentsSection);
    expect(html).toContain("Border Radius");
    expect(html).toContain("Button Roundness");
    expect(html).toContain("Card Style");
  });
});
