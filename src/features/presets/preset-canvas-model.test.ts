/**
 * preset-canvas-model.test.ts — the picture the authoring canvas draws.
 *
 * The canvas is a component; what it draws is data. These cases pin that data:
 * one node per node of the model, one edge per edge of the model, and the
 * place a node was moved to.
 *
 * The moves are the canvas's own state and not the model's: a preset stores
 * nodes and edges, and where a card sits on the screen is a picture of the
 * model rather than a part of it.
 *
 * The gestures are the model's: a card that is renamed, removed, made the root
 * or switched between asking and answering changes the graph, and every one of
 * those changes goes through the same reducer the list uses.
 */

import { describe, expect, it } from "bun:test";

import type { PresetDraft } from "@/lib/api/presets";
import {
  canvasContentKey,
  canvasEdit,
  canvasEdgeIndex,
  canvasNodeActions,
  moveCanvasNode,
  presetCanvasElements,
} from "./preset-canvas-model";

/**
 * The graph the cases draw: a root, a branch under it, an answer under the
 * branch, and a second answer that hangs off the root.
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

describe("the canvas's picture", () => {
  it("draws one node per node of the model", () => {
    const { nodes } = presetCanvasElements(DRAFT);

    expect(nodes).toHaveLength(Object.keys(DRAFT.nodes).length);
  });

  it("draws each node under the id the model knows it by", () => {
    const { nodes } = presetCanvasElements(DRAFT);

    expect(nodes.map((node) => node.id).sort()).toEqual(["answer", "root", "search", "summarize"]);
  });

  it("carries the name and the flags of the node", () => {
    const { nodes } = presetCanvasElements(DRAFT);
    const root = nodes.find((node) => node.id === "root");

    expect(root?.data.name).toBe("Root");
    expect(root?.data.isRoot).toBe(true);
    expect(root?.data.isBranch).toBe(true);
  });

  it("draws one edge per edge of the model", () => {
    const { edges } = presetCanvasElements(DRAFT);

    expect(edges).toHaveLength(DRAFT.edges.length);
    expect(edges.map((edge) => [edge.source, edge.target])).toContainEqual(["search", "answer"]);
  });

  it("draws the root above the nodes under it", () => {
    const { nodes } = presetCanvasElements(DRAFT);
    const root = nodes.find((node) => node.id === "root");
    const search = nodes.find((node) => node.id === "search");

    expect(root?.position.y).toBeLessThan(search?.position.y ?? 0);
  });

  it("draws the node where the author moved it", () => {
    const { nodes } = presetCanvasElements(DRAFT, { search: { x: 120, y: 340 } });
    const search = nodes.find((node) => node.id === "search");

    expect(search?.position).toEqual({ x: 120, y: 340 });
  });
});

describe("a move on the canvas", () => {
  it("is remembered as the canvas's own state", () => {
    const positions = moveCanvasNode({}, "search", { x: 10, y: 20 });

    expect(positions.search).toEqual({ x: 10, y: 20 });
  });

  it("leaves the model alone", () => {
    // A preset stores nodes and edges. Where a card sits on the screen is a
    // picture of the model, not a part of it, so a move changes no edge and no
    // node: the card is somewhere else and the graph is the same graph.
    const before = presetCanvasElements(DRAFT);
    const positions = moveCanvasNode({}, "search", { x: 10, y: 20 });
    const after = presetCanvasElements(DRAFT, positions);

    expect(after.nodes.find((node) => node.id === "search")?.position).toEqual({ x: 10, y: 20 });
    expect(after.edges).toEqual(before.edges);
    expect(DRAFT.nodes.search?.name).toBe("Search");
    expect(DRAFT.edges).toHaveLength(2);
  });
});

describe("what the canvas does to the model", () => {
  it("joins two nodes the reader dragged together", () => {
    const next = canvasEdit(DRAFT, { kind: "connect", from: "root", to: "summarize" });

    expect(next.edges).toContainEqual(["root", "summarize"]);
  });

  it("adds a node the reader named", () => {
    const next = canvasEdit(DRAFT, { kind: "add", name: "Gather" });

    expect(next.nodes.gather?.name).toBe("Gather");
  });

  it("makes a node the root the walk starts at", () => {
    const next = canvasEdit(DRAFT, { kind: "promote", id: "search" });

    expect(next.nodes.search?.is_root).toBe(true);
    // The graph has one root at a time, so the old one steps down.
    expect(next.nodes.root?.is_root).toBe(false);
  });

  it("switches a node between asking and answering", () => {
    const next = canvasEdit(DRAFT, { kind: "toggle", id: "answer" });

    expect(next.nodes.answer?.is_branch).toBe(true);
  });

  it("removes a node the reader deleted", () => {
    const next = canvasEdit(DRAFT, { kind: "remove", id: "search" });

    expect(next.nodes.search).toBeUndefined();
    expect(next.edges).toEqual([]);
  });

  it("renames a node the reader typed into", () => {
    const next = canvasEdit(DRAFT, { kind: "rename", id: "search", name: "Lookup" });

    expect(next.nodes.search?.name).toBe("Lookup");
  });

  it("cuts the edge the reader cut", () => {
    const next = canvasEdit(DRAFT, { kind: "cut", index: 0 });

    expect(next.edges).toEqual([["search", "answer"]]);
  });

  it("refuses to cut an edge the model does not hold", () => {
    const next = canvasEdit(DRAFT, { kind: "cut", index: 9 });

    expect(next).toBe(DRAFT);
  });
});

describe("the lines of the canvas", () => {
  it("are found again by the id they are drawn with", () => {
    const { edges } = presetCanvasElements(DRAFT);

    expect(canvasEdgeIndex(DRAFT, edges[0]?.id ?? "")).toBe(0);
    expect(canvasEdgeIndex(DRAFT, edges[1]?.id ?? "")).toBe(1);
  });

  it("are not found when the model does not hold them", () => {
    expect(canvasEdgeIndex(DRAFT, "edge-nobody-nothing")).toBe(-1);
  });
});

describe("what a card of the canvas can do", () => {
  it("renames the node through the shared reducer", () => {
    const handed: PresetDraft[] = [];
    const actions = canvasNodeActions(DRAFT, "search", (next) => {
      handed.push(next);
    });

    actions.onRename("Lookup");

    expect(handed[0]?.nodes.search?.name).toBe("Lookup");
    // The same edit the list makes: one reducer, two vocabularies.
    expect(handed[0]).toEqual(canvasEdit(DRAFT, { kind: "rename", id: "search", name: "Lookup" }));
  });

  it("removes the node through the shared reducer", () => {
    const handed: PresetDraft[] = [];
    const actions = canvasNodeActions(DRAFT, "search", (next) => {
      handed.push(next);
    });

    actions.onDelete();

    expect(handed[0]?.nodes.search).toBeUndefined();
    expect(handed[0]).toEqual(canvasEdit(DRAFT, { kind: "remove", id: "search" }));
  });

  it("makes the node the root through the shared reducer", () => {
    const handed: PresetDraft[] = [];
    const actions = canvasNodeActions(DRAFT, "search", (next) => {
      handed.push(next);
    });

    actions.onPromote();

    expect(handed[0]?.nodes.search?.is_root).toBe(true);
    expect(handed[0]).toEqual(canvasEdit(DRAFT, { kind: "promote", id: "search" }));
  });

  it("switches the node between asking and answering through the shared reducer", () => {
    const handed: PresetDraft[] = [];
    const actions = canvasNodeActions(DRAFT, "answer", (next) => {
      handed.push(next);
    });

    actions.onToggle();

    expect(handed[0]?.nodes.answer?.is_branch).toBe(true);
    expect(handed[0]).toEqual(canvasEdit(DRAFT, { kind: "toggle", id: "answer" }));
  });
});

describe("the content of the graph", () => {
  it("is the same for two drafts that hold the same graph", () => {
    expect(canvasContentKey(DRAFT)).toBe(canvasContentKey({ ...DRAFT }));
  });

  it("is not the same once the graph changes", () => {
    const changed = canvasEdit(DRAFT, { kind: "remove", id: "search" });

    expect(canvasContentKey(changed)).not.toBe(canvasContentKey(DRAFT));
  });

  it("is not the same once a node is renamed", () => {
    const changed = canvasEdit(DRAFT, { kind: "rename", id: "search", name: "Lookup" });

    expect(canvasContentKey(changed)).not.toBe(canvasContentKey(DRAFT));
  });
});
