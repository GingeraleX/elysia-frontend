/**
 * slide-handle.test.tsx — the handle that slides a panel in and out.
 *
 * Two properties are worth pinning: which way a drag reads, and that the two
 * orientations are the same element turned rather than two elements that
 * happen to look alike. The first is a rule and is tested as one; the second
 * is a rendering, and the rendered classes are what tell the two apart.
 */

import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { SlideHandle, slideIntent } from "./slide-handle";

describe("the slide handle's drag", () => {
  it("means nothing when the gesture did not travel", () => {
    // A reader who taps the handle and lets go must not move the panel.
    expect(slideIntent(0, 0)).toBeNull();
    expect(slideIntent(12, 90)).toBeNull();
    expect(slideIntent(-12, -90)).toBeNull();
  });

  it("reads the way the panel opens as open", () => {
    expect(slideIntent(40, 0)).toBe(true);
    expect(slideIntent(-40, 0)).toBe(false);
  });

  it("counts a flick on its own", () => {
    // A quick flick travels too little to be a drag and still means something.
    expect(slideIntent(4, 500)).toBe(true);
    expect(slideIntent(-4, -500)).toBe(false);
  });

  it("believes the distance over the flick", () => {
    // The reader dragged it one way and let go of it the other way: the
    // distance is the deliberate part.
    expect(slideIntent(40, -500)).toBe(true);
    expect(slideIntent(-40, 500)).toBe(false);
  });
});

describe("the slide handle", () => {
  const markup = (orientation: "vertical" | "horizontal", open: boolean): string =>
    renderToStaticMarkup(
      <SlideHandle
        orientation={orientation}
        label="Toggle the sidebar"
        open={open}
        onOpenChange={() => {}}
      />,
    );

  it("hangs under a bar as a wide pill with a bar across it", () => {
    const rendered = markup("vertical", false);
    expect(rendered).toContain("w-16");
    expect(rendered).toContain("h-[3px]");
    expect(rendered).toContain("w-7");
  });

  it("hangs beside a panel as a tall pill with a bar down it", () => {
    const rendered = markup("horizontal", true);
    expect(rendered).toContain("h-16");
    expect(rendered).toContain("w-[3px]");
    expect(rendered).toContain("h-7");
  });

  it("says whether the panel it rides is open", () => {
    expect(markup("vertical", true)).toContain('aria-expanded="true"');
    expect(markup("vertical", false)).toContain('aria-expanded="false"');
  });

  it("names itself in the reader's language", () => {
    expect(markup("vertical", false)).toContain("Toggle the sidebar");
  });
});
