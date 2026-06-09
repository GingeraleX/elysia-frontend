/**
 * Preset-graph rules the editor applies to a draft.
 *
 * Both `slug` (the id-normalisation) and `patchNodePreservingRoot`
 * (the exactly-one-root rule) are pure over a PresetGraph. Extracting
 * them means the invariant "promoting a node demotes the previous
 * root" is pinned by a unit test rather than by rendering the editor.
 */
import type { PresetDraft, PresetNode } from "@/lib/api/presets";

/**
 * Turn a display name into the map key a node is stored under.
 *
 * Whitespace and every non-alphanumeric run collapse to `_`, then
 * leading and trailing `_` are trimmed, and the whole thing is capped
 * at 48 characters. An input with no alphanumeric content — an empty
 * string, `"   "`, `"---"` — returns `""`, which the caller reads as
 * "not a valid name for a node" and refuses to add.
 */
export function slug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

/**
 * Applies a patch to one node while preserving the "exactly one
 * root" invariant.
 *
 * Passing `is_root: true` demotes every other node that currently
 * claims the root flag; passing `is_root: false` on the root leaves
 * the graph without one, which the backend validator rejects with
 * `no_root` on save — the editor does not silently repair that, on
 * purpose, because a user unchecking "root" on the only root means
 * "let me pick the new one" and the second click promotes it.
 */
export function patchNodePreservingRoot(
  graph: PresetDraft,
  id: string,
  patch: Partial<PresetNode>,
): PresetDraft {
  const node = graph.nodes[id];
  if (!node) return graph;
  const nodes: Record<string, PresetNode> = { ...graph.nodes };
  if (patch.is_root === true) {
    for (const [key, candidate] of Object.entries(nodes)) {
      if (candidate.is_root) nodes[key] = { ...candidate, is_root: false };
    }
  }
  nodes[id] = { ...node, ...patch };
  return { ...graph, nodes };
}

/**
 * Removes a node AND every edge that touches it, so the graph does
 * not retain a dangling reference; the backend rejects an edge whose
 * endpoints were dropped.
 */
export function removeNodeAndItsEdges(graph: PresetDraft, id: string): PresetDraft {
  const nodes = { ...graph.nodes };
  delete nodes[id];
  return {
    ...graph,
    nodes,
    edges: graph.edges.filter(([from, to]) => from !== id && to !== id),
  };
}
