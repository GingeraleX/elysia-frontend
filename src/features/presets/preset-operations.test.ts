/**
 * preset-operations.test.ts — the edits a preset author makes.
 *
 * The node list and the canvas are two surfaces over one model, so what an
 * edit *means* has to live in one place: a graph edited on the canvas and a
 * graph edited in the list are the same graph, and the only thing that decides
 * how it changes is this module.
 *
 * These cases pin two things: what an edit does, and — as important — what an
 * edit refuses to do. A refusal returns the draft untouched, which is also
 * what keeps the undo stack from filling with steps that changed nothing.
 */

import { describe, expect, it } from "bun:test";

import type { PresetDraft } from "@/lib/api/presets";
import { applyEdit, canConnect } from "./preset-operations";

/**
 * A graph with the shape a preset usually has: a root, a branch under it, an
 * answer under the branch, and a second answer that hangs off the root.
 *
 * ```
 * root ── search ── answer
 *   └──── summarize
 * ```
 */
const DRAFT: PresetDraft = {
  name: "A preset",
  nodes: {
    root: {
      id: "root",
      name: "Root",
      description: null,
      instruction: null,
      is_branch: true,
      is_root: true,
    },
    search: {
      id: "search",
      name: "Search",
      description: null,
      instruction: null,
      is_branch: true,
      is_root: false,
    },
    answer: {
      id: "answer",
      name: "Answer",
      description: null,
      instruction: null,
      is_branch: false,
      is_root: false,
    },
    summarize: {
      id: "summarize",
      name: "Summarize",
      description: null,
      instruction: null,
      is_branch: false,
      is_root: false,
    },
  },
  edges: [
    ["root", "search"],
    ["search", "answer"],
  ],
};

describe("adding a node", () => {
  it("stores it under the slug of its name", () => {
    const next = applyEdit(DRAFT, { kind: "addNode", name: "Web Search" });

    expect(next.nodes["web_search"]?.name).toBe("Web Search");
  });

  it("refuses a name that has no word in it", () => {
    // The slug of "---" is empty, and a node under an empty key is a node the
    // backend refuses to store.
    expect(applyEdit(DRAFT, { kind: "addNode", name: "---" })).toBe(DRAFT);
  });

  it("refuses a second node with the same id", () => {
    expect(applyEdit(DRAFT, { kind: "addNode", name: "Search" })).toBe(DRAFT);
  });
});

describe("editing a node", () => {
  it("renames it", () => {
    const next = applyEdit(DRAFT, { kind: "renameNode", id: "search", name: "Lookup" });

    expect(next.nodes.search?.name).toBe("Lookup");
  });

  it("keeps exactly one root when a node is promoted", () => {
    const next = applyEdit(DRAFT, { kind: "setRoot", id: "search" });

    expect(next.nodes.root?.is_root).toBe(false);
    expect(next.nodes.search?.is_root).toBe(true);
  });

  it("toggles it between a branch and an answer", () => {
    const branch = applyEdit(DRAFT, { kind: "toggleBranch", id: "answer" });

    expect(branch.nodes.answer?.is_branch).toBe(true);
    expect(applyEdit(branch, { kind: "toggleBranch", id: "answer" }).nodes.answer?.is_branch).toBe(
      false,
    );
  });

  it("removes it and the edges that touched it", () => {
    const next = applyEdit(DRAFT, { kind: "deleteNode", id: "search" });

    expect(next.nodes.search).toBeUndefined();
    expect(next.edges).toEqual([]);
  });
});

describe("connecting two nodes", () => {
  it("adds the edge", () => {
    const next = applyEdit(DRAFT, { kind: "connect", from: "root", to: "summarize" });

    expect(next.edges).toContainEqual(["root", "summarize"]);
  });

  it("refuses a node connected to itself", () => {
    expect(applyEdit(DRAFT, { kind: "connect", from: "search", to: "search" })).toBe(DRAFT);
  });

  it("refuses an edge that is already there", () => {
    expect(applyEdit(DRAFT, { kind: "connect", from: "root", to: "search" })).toBe(DRAFT);
  });

  it("refuses a node the graph does not have", () => {
    expect(applyEdit(DRAFT, { kind: "connect", from: "root", to: "ghost" })).toBe(DRAFT);
  });

  it("refuses an edge into the root", () => {
    // The root is where the walk starts; an edge into it would give the root
    // a parent, and the backend refuses a graph with one.
    expect(applyEdit(DRAFT, { kind: "connect", from: "search", to: "root" })).toBe(DRAFT);
  });

  it("refuses a second parent for a node", () => {
    expect(applyEdit(DRAFT, { kind: "connect", from: "root", to: "answer" })).toBe(DRAFT);
  });

  it("refuses an edge that closes a loop", () => {
    // search → answer is already there, so answer → search would close it.
    expect(applyEdit(DRAFT, { kind: "connect", from: "answer", to: "search" })).toBe(DRAFT);
  });
});

describe("disconnecting two nodes", () => {
  it("removes the edge at the index", () => {
    const next = applyEdit(DRAFT, { kind: "disconnect", index: 0 });

    expect(next.edges).toEqual([["search", "answer"]]);
  });

  it("refuses an index that names no edge", () => {
    expect(applyEdit(DRAFT, { kind: "disconnect", index: 9 })).toBe(DRAFT);
  });
});

describe("renaming the preset", () => {
  it("changes the name and nothing else", () => {
    const next = applyEdit(DRAFT, { kind: "renamePreset", name: "Another" });

    expect(next.name).toBe("Another");
    expect(next.nodes).toBe(DRAFT.nodes);
    expect(next.edges).toBe(DRAFT.edges);
  });
});

describe("the connections a graph allows", () => {
  it("allows an edge between two nodes it does not have yet", () => {
    expect(canConnect(DRAFT, "root", "summarize")).toBe(true);
  });

  it("allows an edge that gives a node its first parent", () => {
    expect(canConnect(DRAFT, "search", "summarize")).toBe(true);
  });

  it("refuses an edge the graph already has", () => {
    expect(canConnect(DRAFT, "root", "search")).toBe(false);
  });

  it("refuses an edge that closes a loop", () => {
    expect(canConnect(DRAFT, "answer", "search")).toBe(false);
  });

  it("refuses an edge into the root", () => {
    expect(canConnect(DRAFT, "search", "root")).toBe(false);
  });

  it("refuses a second parent for a node", () => {
    expect(canConnect(DRAFT, "root", "answer")).toBe(false);
  });
});
