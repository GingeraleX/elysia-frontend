/**
 * preset-operations.ts — the edits a preset author makes, as one reducer.
 *
 * The node list and the canvas are two ways of doing the same thing, so they
 * must not be two ways of *changing* the model: a graph edited on the canvas
 * and a graph edited in the list are the same graph, and the only thing that
 * decides what an edit means is this module.
 *
 * Every function here is pure over a `PresetDraft` — the shape `POST /presets`
 * takes — and none of them knows about React, a canvas or a pointer. That is
 * what makes the two surfaces comparable: a test can ask what the canvas does
 * with a gesture and what the list does with a click, and compare the two
 * drafts that come out.
 *
 * A refused edit returns the draft **untouched** — the same object, not a copy
 * of it. The history reducer compares snapshots by value, so a refusal
 * records no undo step, and an author who tries an edge the graph cannot take
 * is not left with a step that changes nothing.
 */

import type { PresetDraft, PresetNode } from "@/lib/api/presets";
import { patchNodePreservingRoot, removeNodeAndItsEdges, slug } from "./graph-rules";

/**
 * Everything an author can do to a preset.
 *
 * One vocabulary, shared by every surface: the list builds these, the canvas
 * builds these, and `applyEdit` is the only thing that carries them out.
 */
export type PresetEdit =
  /** Add a node under the slug of its name. */
  | { kind: "addNode"; name: string }
  /** Change the name a node is shown under. */
  | { kind: "renameNode"; id: string; name: string }
  /** Make a node the root; the previous root steps down. */
  | { kind: "setRoot"; id: string }
  /** Switch a node between a branch (it asks) and an answer (it ends). */
  | { kind: "toggleBranch"; id: string }
  /** Remove a node and every edge that touched it. */
  | { kind: "deleteNode"; id: string }
  /** Join two nodes. */
  | { kind: "connect"; from: string; to: string }
  /** Cut the edge at an index. */
  | { kind: "disconnect"; index: number }
  /** Change the name of the preset itself. */
  | { kind: "renamePreset"; name: string };

/**
 * Whether the graph can reach a node from another one.
 *
 * Following the edges outward from `start`, the way the walk does. Used to
 * refuse an edge that would close a loop.
 */
function reaches(draft: PresetDraft, start: string, goal: string): boolean {
  const seen = new Set<string>([start]);
  const queue = [start];
  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) break;
    for (const [from, to] of draft.edges) {
      if (from !== current || seen.has(to)) continue;
      if (to === goal) return true;
      seen.add(to);
      queue.push(to);
    }
  }
  return false;
}

/**
 * Whether an edge between two nodes may be drawn.
 *
 * The rules are the tree's own: a node has one parent, the root has none, the
 * graph has no loops and no edge twice. The backend enforces the same rules
 * when the graph is saved; this copy of them is what lets the author be told
 * at once instead of on the next save.
 *
 * What it does *not* judge is the flags: whether a node asks or answers is
 * what the author says, and the save reports a flag that disagrees with the
 * shape. The canvas keeps the graph a tree; the flags say what it means.
 */
export function canConnect(draft: PresetDraft, from: string, to: string): boolean {
  if (from === to) return false;
  if (!draft.nodes[from] || !draft.nodes[to]) return false;
  if (draft.edges.some(([f, t]) => f === from && t === to)) return false;
  // The root is where the walk starts; an edge into it would give it a parent.
  if (draft.nodes[to]?.is_root) return false;
  // One parent per node: the second edge into a node is a second tree.
  if (draft.edges.some(([, t]) => t === to)) return false;
  // An edge from a node the target can already reach closes a loop.
  if (reaches(draft, to, from)) return false;
  return true;
}

/**
 * Add a node under the slug of its name.
 *
 * The id is the slug, so two names that slug alike are one node: the second
 * one is refused rather than overwriting the first.
 */
function addNode(draft: PresetDraft, name: string): PresetDraft {
  const id = slug(name);
  if (!id || draft.nodes[id]) return draft;
  const node: PresetNode = {
    id,
    name: name.trim(),
    description: null,
    instruction: null,
    is_branch: false,
    is_root: false,
  };
  return { ...draft, nodes: { ...draft.nodes, [id]: node } };
}

/**
 * Carry out one edit, or refuse it.
 *
 * A refusal returns the draft as it came in — the same object — so the undo
 * stack records nothing for an edit that changed nothing.
 */
export function applyEdit(draft: PresetDraft, edit: PresetEdit): PresetDraft {
  switch (edit.kind) {
    case "addNode":
      return addNode(draft, edit.name);
    case "renameNode":
      return patchNodePreservingRoot(draft, edit.id, { name: edit.name });
    case "setRoot":
      return patchNodePreservingRoot(draft, edit.id, { is_root: true });
    case "toggleBranch": {
      const node = draft.nodes[edit.id];
      if (!node) return draft;
      return patchNodePreservingRoot(draft, edit.id, { is_branch: !node.is_branch });
    }
    case "deleteNode":
      return removeNodeAndItsEdges(draft, edit.id);
    case "connect": {
      if (!canConnect(draft, edit.from, edit.to)) return draft;
      return { ...draft, edges: [...draft.edges, [edit.from, edit.to]] };
    }
    case "disconnect": {
      if (edit.index < 0 || edit.index >= draft.edges.length) return draft;
      return { ...draft, edges: draft.edges.filter((_, i) => i !== edit.index) };
    }
    case "renamePreset":
      return { ...draft, name: edit.name };
  }
}
