/**
 * empty-workspace.test.ts — what a workspace with no data should say.
 *
 * The regression this pins: with no collections, the chat page still rendered
 * starter questions, so a tenant that had imported nothing was invited to ask
 * about data that did not exist — and the router answered those questions from
 * the web. An empty tenant gets a tutorial instead, and the four states are
 * decided here so they can be asserted without rendering the page.
 */

import { describe, expect, it } from "bun:test";
import { emptyWorkspaceState } from "./empty-workspace";

const state = (over: Partial<Parameters<typeof emptyWorkspaceState>[0]> = {}) =>
  emptyWorkspaceState({ collections: 0, loading: false, error: null, ...over });

describe("emptyWorkspaceState", () => {
  it("offers the tutorial when the tenant has no data and nothing is pending", () => {
    expect(state()).toBe("onboarding");
  });

  it("never offers starter questions without data — the defect this replaces", () => {
    // The page used to reach "starters" here because the only question it asked
    // was whether the starter request had finished.
    expect(state({ collections: 0 })).not.toBe("starters");
  });

  it("keeps the questions when the tenant has collections", () => {
    expect(state({ collections: 3 })).toBe("starters");
  });

  it("holds a placeholder while the list is still being fetched", () => {
    expect(state({ loading: true })).toBe("loading");
  });

  it("says the list was refused rather than pretending it is empty", () => {
    expect(state({ error: "unauthorized" })).toBe("unavailable");
    // The refusal outranks a collection count: the count is what came back
    // empty when the call failed, not what the tenant has.
    expect(state({ error: "unauthorized", collections: 0 })).toBe("unavailable");
  });
});
