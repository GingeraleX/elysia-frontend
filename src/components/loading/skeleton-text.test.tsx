/**
 * skeleton-text.test.tsx — the placeholder for text that has not arrived.
 *
 * A skeleton is not decorative filler: it holds the shape of the paragraph it
 * replaces, which is why the last line is short. Every ad-hoc `animate-pulse`
 * div that used to stand in for text — the starter chips, the explorer rows,
 * the file list — now goes through this one component so the rhythm matches.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { SkeletonText } from "./skeleton-text";

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("SkeletonText", () => {
  it("renders one bar per line", () => {
    const html = renderToStaticMarkup(<SkeletonText lines={4} />);
    expect(count(html, "animate-pulse")).toBe(4);
  });

  it("defaults to a single line", () => {
    expect(count(renderToStaticMarkup(<SkeletonText />), "animate-pulse")).toBe(1);
  });

  it("ends on a short line, so the block reads as a paragraph", () => {
    const html = renderToStaticMarkup(<SkeletonText lines={3} />);
    expect(html).toContain("width:100%");
    expect(html).toContain("width:60%");
  });

  it("is hidden from assistive technology", () => {
    // The status line beside it already announces the wait; reading four
    // anonymous rectangles would be noise.
    expect(renderToStaticMarkup(<SkeletonText lines={2} />)).toContain('aria-hidden="true"');
  });

  it("takes the caller's spacing without losing its own", () => {
    const html = renderToStaticMarkup(<SkeletonText lines={2} className="mt-4" />);
    expect(html).toContain("mt-4");
    expect(html).toContain("flex-col");
  });
});
