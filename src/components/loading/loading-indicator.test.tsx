/**
 * loading-indicator.test.tsx — one loading style, and it is glowing text.
 *
 * The app answered "something is loading" six different ways: a ring spinner,
 * two ring-plus-text screens, glowing text in four places, two separate dot
 * animations and a fixed bottom-right status dot. This file pins the
 * replacement so a call site cannot invent a seventh look: the indicator is
 * always the same `shine` text, and only its size and its container differ.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { LoadingIndicator, type LoadingIndicatorProps } from "./loading-indicator";

const markup = (props: LoadingIndicatorProps) =>
  renderToStaticMarkup(<LoadingIndicator {...props} />);

describe("LoadingIndicator", () => {
  it("renders the label as the page's status line", () => {
    const html = markup({ label: "Searching collections…" });
    expect(html).toContain("Searching collections…");
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
  });

  it("uses the one glow animation, never a spinner", () => {
    const html = markup({ label: "Loading" });
    expect(html).toContain("shine");
    expect(html).not.toContain("animate-spin");
  });

  it("sizes the text without changing the style", () => {
    expect(markup({ label: "x", size: "xs" })).toContain("text-[11px]");
    expect(markup({ label: "x", size: "sm" })).toContain("text-[12.5px]");
    expect(markup({ label: "x", size: "lg" })).toContain("text-lg");
    for (const size of ["xs", "sm", "md", "lg"] as const) {
      expect(markup({ label: "x", size })).toContain("shine");
    }
  });

  it("pane fills the area it is given, centred", () => {
    const html = markup({ label: "x", layout: "pane" });
    expect(html).toContain("h-full");
    expect(html).toContain("justify-center");
    expect(html).toContain("items-center");
  });

  it("screen is the fixed overlay used before the shell exists", () => {
    const html = markup({ label: "x", layout: "screen" });
    expect(html).toContain("fixed inset-0");
    expect(html).toContain("z-50");
  });

  it("inline adds no container of its own", () => {
    const html = markup({ label: "x" });
    expect(html).not.toContain("fixed inset-0");
    expect(html).not.toContain("justify-center");
  });

  it("falls back to the localized loading label", () => {
    // Without a provider the hook's default translates a key to itself, which
    // is exactly the path a call site takes when it passes no label.
    expect(markup({})).toContain("general.loading");
  });
});
