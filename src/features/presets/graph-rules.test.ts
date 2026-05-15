import { describe, expect, it } from "bun:test";
import { patchNodePreservingRoot, removeNodeAndItsEdges, slug } from "./graph-rules";
import type { PresetDraft, PresetNode } from "@/lib/api/presets";

/**
 * Characterization for the preset editor's graph rules.
 *
 * The editor commits every one of these through `usePresetDraft`'s
 * undoable reducer, so a wrong merge silently propagates to the saved
 * graph on the next "Save". None of the three depend on React, so
 * each branch is one assertion.
 */

const node = (over: Partial<PresetNode> & { id: string }): PresetNode => ({
  name: over.id,
  description: null,
  instruction: null,
  is_branch: false,
  is_root: false,
  ...over,
});

const graph = (nodes: Record<string, PresetNode>, edges: [string, string][] = []): PresetDraft => ({
  name: "g",
  nodes,
  edges,
});

describe("slug", () => {
  it("lowercases and joins every non-alphanumeric run with an underscore", () => {
    expect(slug("Query Router")).toBe("query_router");
    expect(slug("Query -- Router")).toBe("query_router");
    expect(slug("a.b.c")).toBe("a_b_c");
  });

  it("strips leading and trailing separators", () => {
    expect(slug("  hello  ")).toBe("hello");
    expect(slug("---hello---")).toBe("hello");
  });

  it("caps the result at 48 characters", () => {
    expect(slug("x".repeat(60))).toBe("x".repeat(48));
  });

  it("returns an empty string when nothing alphanumeric survives", () => {
    expect(slug("")).toBe("");
    expect(slug("   ")).toBe("");
    expect(slug("---")).toBe("");
  });
});

describe("patchNodePreservingRoot", () => {
  it("returns the graph unchanged when the id is not present", () => {
    const g = graph({ existing: node({ id: "existing" }) });
    expect(patchNodePreservingRoot(g, "missing", { is_root: true })).toBe(g);
  });

  it("demotes the previous root when promoting a new node", () => {
    const g = graph({
      a: node({ id: "a", is_root: true }),
      b: node({ id: "b" }),
    });
    const next = patchNodePreservingRoot(g, "b", { is_root: true });
    expect(next.nodes.a?.is_root).toBe(false);
    expect(next.nodes.b?.is_root).toBe(true);
  });

  it("leaves the graph without a root when the sole root is demoted by name", () => {
    // This is deliberate: a user unchecking "root" on the only root
    // means "let me pick the new one", and the backend rejects with
    // `no_root` on save. The editor does not silently repair it.
    const g = graph({ a: node({ id: "a", is_root: true }) });
    const next = patchNodePreservingRoot(g, "a", { is_root: false });
    expect(next.nodes.a?.is_root).toBe(false);
  });

  it("does not touch other nodes when the patch is not about is_root", () => {
    const g = graph({
      a: node({ id: "a", is_root: true }),
      b: node({ id: "b" }),
    });
    const next = patchNodePreservingRoot(g, "b", { name: "Renamed" });
    expect(next.nodes.b?.name).toBe("Renamed");
    expect(next.nodes.a?.is_root).toBe(true);
  });
});

describe("removeNodeAndItsEdges", () => {
  it("drops the node and every edge that mentions it", () => {
    const g = graph(
      {
        a: node({ id: "a" }),
        b: node({ id: "b" }),
        c: node({ id: "c" }),
      },
      [
        ["a", "b"],
        ["b", "c"],
        ["a", "c"],
      ],
    );
    const next = removeNodeAndItsEdges(g, "b");
    expect(next.nodes.b).toBeUndefined();
    expect(next.edges).toEqual([["a", "c"]]);
  });

  it("leaves an untouched graph identical when the id is not present", () => {
    const g = graph({ a: node({ id: "a" }) }, [["a", "a"]]);
    const next = removeNodeAndItsEdges(g, "missing");
    expect(next.nodes.a).toEqual(g.nodes.a);
    expect(next.edges).toEqual([["a", "a"]]);
  });
});
