/**
 * slide-handle.test.tsx — the handle that slides a panel in and out.
 *
 * The gesture has three rules worth pinning, and they are pure arithmetic so
 * they are tested as such: the panel tracks the pointer exactly (so the reader
 * can see inside before committing), it never leaves its slot, and a drag
 * that reaches halfway decides the panel's fate on release. The rendering
 * tests pin that the two orientations are the same element turned rather than
 * two elements that happen to look alike, and that the handle is a surface the
 * reader can see: a hairline on the panel's border is not a handle.
 */

import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  SLIDE_COMMIT_FRACTION,
  SlideHandle,
  slideCommit,
  slideProgress,
  slideReveal,
} from "./slide-handle";

const TRAVEL = 200;

describe("the slide handle's progress", () => {
  it("is where the panel is, between closed and open", () => {
    expect(slideProgress(false, 0, TRAVEL)).toBe(0);
    expect(slideProgress(false, TRAVEL / 2, TRAVEL)).toBe(0.5);
    expect(slideProgress(false, TRAVEL, TRAVEL)).toBe(1);
    expect(slideProgress(true, 0, TRAVEL)).toBe(1);
    expect(slideProgress(true, -TRAVEL / 2, TRAVEL)).toBe(0.5);
    expect(slideProgress(true, -TRAVEL, TRAVEL)).toBe(0);
  });

  it("stays put when the panel has nowhere to travel", () => {
    expect(slideProgress(false, 40, 0)).toBe(0);
    expect(slideProgress(true, 40, 0)).toBe(1);
  });
});

describe("the slide handle's reveal", () => {
  it("tracks the pointer exactly, so the drawer comes with the finger", () => {
    expect(slideReveal(false, TRAVEL * 0.25, TRAVEL)).toBe(0.25);
    expect(slideReveal(false, TRAVEL * 0.75, TRAVEL)).toBe(0.75);
    expect(slideReveal(true, -TRAVEL * 0.25, TRAVEL)).toBe(0.75);
  });

  it("stops at the open end rather than pushing the panel out of its slot", () => {
    // Past the end the drawer is home. A panel that kept going would leave the
    // layout holding more room than the panel itself, and the handle would
    // come away from the edge it rides.
    expect(slideReveal(false, TRAVEL * 1.5, TRAVEL)).toBe(1);
    expect(slideReveal(true, TRAVEL * 0.5, TRAVEL)).toBe(1);
  });

  it("stops at the closed end as well", () => {
    expect(slideReveal(true, -TRAVEL * 1.5, TRAVEL)).toBe(0);
    expect(slideReveal(false, -TRAVEL * 0.5, TRAVEL)).toBe(0);
  });
});

describe("the slide handle's commit", () => {
  it("opens the panel when the drag reaches halfway", () => {
    expect(slideCommit(false, TRAVEL * 0.6, 0, TRAVEL)).toBe(true);
    expect(slideCommit(true, -TRAVEL * 0.6, 0, TRAVEL)).toBe(false);
  });

  it("leaves the panel alone when the drag falls short", () => {
    // A peek is not an answer: the reader can look without having opened it.
    expect(slideCommit(false, TRAVEL * 0.4, 0, TRAVEL)).toBeNull();
    expect(slideCommit(true, -TRAVEL * 0.4, 0, TRAVEL)).toBeNull();
  });

  it("counts a flick on its own", () => {
    // A quick flick travels too little to be a drag and still means something.
    expect(slideCommit(false, 4, 500, TRAVEL)).toBe(true);
    expect(slideCommit(true, -4, -500, TRAVEL)).toBe(false);
  });

  it("ignores a flick that agrees with the panel's own state", () => {
    // Flicking a closed panel shut says nothing.
    expect(slideCommit(false, 4, -500, TRAVEL)).toBeNull();
    expect(slideCommit(true, -4, 500, TRAVEL)).toBeNull();
  });

  it("believes the distance over the flick", () => {
    // The reader dragged it one way and let go of it the other way: the
    // distance is the deliberate part.
    expect(slideCommit(false, TRAVEL * 0.6, -500, TRAVEL)).toBe(true);
    expect(slideCommit(true, -TRAVEL * 0.6, 500, TRAVEL)).toBe(false);
  });

  it("commits halfway, not at the end", () => {
    expect(SLIDE_COMMIT_FRACTION).toBe(0.5);
  });
});

describe("the slide handle", () => {
  const markup = (orientation: "vertical" | "horizontal", open: boolean): string =>
    renderToStaticMarkup(
      <SlideHandle
        orientation={orientation}
        label="Toggle the sidebar"
        open={open}
        travel={() => TRAVEL}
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

  it("takes the pointer itself, so a finger can drag it", () => {
    expect(markup("vertical", false)).toContain("touch-none");
  });

  it("is a surface the reader can see, not a hairline on the border", () => {
    // A handle that cannot be seen is a handle that is not there.
    const rendered = markup("vertical", false);
    expect(rendered).toContain("bg-background/90");
    expect(rendered).toContain("border-border/70");
    expect(rendered).toContain("bg-secondary");
  });

  it("leaves the edge that meets the panel unbordered, so it belongs to it", () => {
    // The bar it hangs from: the tab's top edge meets it.
    expect(markup("vertical", false)).toContain("border-t-0");
    // The panel it rides beside: the tab's left edge meets it.
    expect(markup("horizontal", true)).toContain("border-l-0");
  });
});
