/**
 * reasoning-tabs.test.ts — the pages of the reasoning panel.
 *
 * The panel used to be two views: the reasoning view explained a turn to
 * whoever asked the question, and the inspector took the same turn apart for
 * whoever owns the deployment. They are one panel now, and the pages of it are
 * a vocabulary of their own — so the order, the landing page and the gate are
 * decided here, once, rather than by three components that each keep a list.
 *
 * Two properties matter enough to pin. The reader lands on the flow, because
 * the picture of the path is the one thing that needs no vocabulary to read.
 * And the technical pages are absent for a reader who is not the owner: a page
 * that answers "not for you" is worse than no page at all.
 */
import { describe, expect, it } from "bun:test";
import {
  DEFAULT_REASONING_TAB,
  REASONING_TABS,
  REASONING_TAB_LABELS,
  resolveReasoningTab,
  visibleReasoningTabs,
} from "./reasoning-tabs";

/** A deployment's owner, looking at a conversation that has routed. */
const OWNER = { isOwner: true, hasFlow: true };

/** Whoever asked the question, looking at the same conversation. */
const READER = { isOwner: false, hasFlow: true };

describe("the pages of the reasoning panel", () => {
  it("puts the flow first and lands the reader on it", () => {
    expect(REASONING_TABS[0]).toBe("flow");
    expect(DEFAULT_REASONING_TAB).toBe("flow");
  });

  it("names every page with a label of its own", () => {
    const labels = REASONING_TABS.map((tab) => REASONING_TAB_LABELS[tab]);

    expect(labels.every((label) => label.startsWith("chat.reasoning"))).toBe(true);
    expect(new Set(labels).size).toBe(REASONING_TABS.length);
  });

  it("offers the technical pages to the owner of the deployment", () => {
    expect(visibleReasoningTabs(OWNER)).toEqual([
      "flow",
      "overview",
      "evidence",
      "timing",
      "prompts",
    ]);
  });

  it("offers none of the technical pages to anyone else", () => {
    // The gate is the bar's own rule, moved inward: the panel shows what the
    // reader may open rather than what they may not.
    expect(visibleReasoningTabs(READER)).toEqual(["flow", "overview", "evidence"]);
  });

  it("leaves out the flow when there is no path to draw", () => {
    // A conversation that has not routed has no graph. Landing on an empty
    // canvas would read as a broken page, so the reader lands on the overview.
    const tabs = visibleReasoningTabs({ isOwner: false, hasFlow: false });

    expect(tabs).toEqual(["overview", "evidence"]);
    expect(resolveReasoningTab("flow", { isOwner: false, hasFlow: false })).toBe("overview");
  });
});

describe("the page a reader may open", () => {
  it("keeps a page that is still offered", () => {
    expect(resolveReasoningTab("prompts", OWNER)).toBe("prompts");
  });

  it("falls back to the landing page for one that is not", () => {
    // A role can change under an open panel, and a conversation can lose its
    // graph. The page must resolve to one the reader may actually read.
    expect(resolveReasoningTab("prompts", READER)).toBe("flow");
    expect(resolveReasoningTab("timing", READER)).toBe("flow");
  });
});
