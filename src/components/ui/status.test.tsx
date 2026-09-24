/**
 * status.test.tsx — how the application says what is running.
 *
 * The dot and the pill were drawn by three features with three sets of
 * colours: a green step for "ready", an amber step for "booting", a grey step
 * for "not running". A tenant that re-themes the application re-themed the
 * tokens and left the three dots alone, so the one element that reports
 * whether a model is loaded was the one element that ignored the theme.
 *
 * The mapping is therefore pinned here: a state resolves to a token, and never
 * to a palette step.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { StatusDot, StatusPill } from "./status";

/** The class attribute of the first element in the rendered markup. */
function firstClass(html: string): string {
  const match = html.match(/class="([^"]*)"/);
  if (!match?.[1]) throw new Error(`no class attribute in ${html}`);
  return match[1];
}

describe("StatusDot", () => {
  it("draws every state with a theme token, never with a palette step", () => {
    for (const state of ["ready", "loading", "warning", "idle", "inactive"] as const) {
      const classes = firstClass(renderToStaticMarkup(<StatusDot state={state} />));
      expect(classes).toMatch(/bg-(accent|warning|muted)/);
      expect(classes).not.toMatch(/bg-(emerald|amber|zinc|gray)-/);
    }
  });

  it("pulses while the thing is still waking up", () => {
    const classes = firstClass(renderToStaticMarkup(<StatusDot state="loading" />));
    expect(classes).toContain("animate-pulse");
  });

  it("does not pulse when the thing is finished but has nothing to show", () => {
    // A warning is a settled state, not a wait: a reader who sees it pulsing
    // waits for something that will never arrive.
    const classes = firstClass(renderToStaticMarkup(<StatusDot state="warning" />));
    expect(classes).not.toContain("animate-pulse");
  });

  it("is a picture for the reader when it has words, and nothing otherwise", () => {
    const labelled = renderToStaticMarkup(<StatusDot state="ready" label="Router ready" />);
    expect(labelled).toContain('aria-label="Router ready"');
    expect(labelled).toContain('role="img"');

    const bare = renderToStaticMarkup(<StatusDot state="ready" />);
    expect(bare).toContain('aria-hidden="true"');
  });
});

describe("StatusPill", () => {
  it("carries the label it is given", () => {
    const html = renderToStaticMarkup(<StatusPill label="Vision" />);
    expect(html).toContain("Vision");
  });

  it("is drawn with the border token, not with the foreground colour", () => {
    const classes = firstClass(renderToStaticMarkup(<StatusPill label="Vision" />));
    expect(classes).toContain("border-border");
    expect(classes).not.toContain("border-foreground");
  });

  it("names its tone rather than colouring itself", () => {
    const accent = firstClass(renderToStaticMarkup(<StatusPill label="Vision" tone="accent" />));
    expect(accent).toContain("border-accent");
    expect(accent).not.toMatch(/border-(emerald|amber|zinc|gray)-/);
  });
});
