/**
 * presets.test.ts — how a stored preset graph is decoded, and what the editor may show.
 *
 * The node's identity is the **map key**: `PresetGraph.nodes` is keyed by node id,
 * and the backend normalises every node to `id: key` on the way in and rejects a
 * body whose `id` disagrees with its key (`invalid_node`). The client's decoder
 * instead required an `id` in the body and kept it as written, which produced two
 * graphs the editor can display but cannot save:
 *
 *  - a node with no `id` was dropped, while its edges stayed — so an old row, or
 *    one authored by a script, opens as a graph with edges pointing at nothing,
 *    and saving it fails with `unknown_endpoint` naming a node the user cannot see;
 *  - a node whose `id` disagreed with its key kept the stale id, and saving it
 *    fails with `invalid_node` naming an id the UI does not let anyone edit.
 *
 * The decoder now follows the backend's rule, so what the editor renders is what
 * the backend will accept.
 */
import { describe, expect, it } from "bun:test";
import { asPresetDetail } from "./presets";

const detail = (graph: Record<string, unknown>) => asPresetDetail({ id: "p1", name: "P", graph });

describe("asPresetDetail", () => {
  it("takes the node id from its key, which is what the backend stores", () => {
    const parsed = detail({
      nodes: { root: { name: "Root", is_root: true, is_branch: false } },
      edges: [],
    });
    expect(parsed.graph.nodes.root).toEqual({
      id: "root",
      name: "Root",
      description: null,
      instruction: null,
      is_branch: false,
      is_root: true,
    });
  });

  it("overrides an id that disagrees with the key", () => {
    // The backend refuses this on write, so trusting the body here would render a
    // graph the editor can never save.
    const parsed = detail({
      nodes: { root: { id: "stale", name: "Root", is_root: true, is_branch: false } },
      edges: [],
    });
    expect(parsed.graph.nodes.root?.id).toBe("root");
  });

  it("keeps every node, so an edge never points at one that vanished", () => {
    const parsed = detail({
      nodes: {
        root: { name: "Root", is_root: true, is_branch: true },
        answer: { name: "Answer", is_root: false, is_branch: false },
      },
      edges: [["root", "answer"]],
    });
    expect(Object.keys(parsed.graph.nodes).sort()).toEqual(["answer", "root"]);
    for (const [from, to] of parsed.graph.edges) {
      expect(parsed.graph.nodes[from]).toBeDefined();
      expect(parsed.graph.nodes[to]).toBeDefined();
    }
  });

  it("drops a node that is not an object, and any edge left dangling", () => {
    // The one case where dropping is right: there is nothing to name.
    const parsed = detail({
      nodes: { root: { name: "Root", is_root: true, is_branch: true }, junk: "not a node" },
      edges: [["root", "junk"]],
    });
    expect(Object.keys(parsed.graph.nodes)).toEqual(["root"]);
    expect(parsed.graph.edges).toEqual([]);
  });

  it("reads a missing or misspelled field as its default", () => {
    const parsed = detail({
      nodes: { root: { name: 7, description: 3, is_root: "yes" } },
      edges: [],
    });
    expect(parsed.graph.nodes.root).toEqual({
      id: "root",
      name: "",
      description: null,
      instruction: null,
      is_branch: false,
      is_root: false,
    });
  });
});
