/**
 * flow-display.test.tsx — how the reader moves around the canvas.
 *
 * The canvas opens framed on the walk the focused turn took, because fitting
 * every branch the tenant has puts fourteen cards on screen at a zoom where
 * none of their names can be read. That framing has a cost: the other turns of
 * the stack, and the branches this turn did not take, are drawn off-camera. A
 * pan reaches them on a desktop with a wheel and on a phone with a finger, but
 * nothing on screen said they were there.
 *
 * So the canvas carries its own controls, and what is pinned here is which ones
 * — a lock button would be a dead control on a canvas whose nodes cannot be
 * dragged, connected or selected. Their labels are asked for in the reader's
 * language through the library's own config, which it applies after mount, so
 * that part is pinned in the browser spec rather than against static markup.
 */
import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ReactFlowProvider } from "@xyflow/react";
import type { GraphPayload } from "@enviria/contracts";
import type { FlowTurn } from "@/lib/flow-graph";
import FlowDisplay from "./flow-display";

const GRAPH: GraphPayload = {
  nodes: {
    root: {
      id: "root",
      name: "Root",
      description: null,
      instruction: null,
      is_branch: true,
      is_root: true,
    },
  },
  edges: [],
};

/** One routed turn, which is all the canvas needs to draw its controls. */
const turns: FlowTurn[] = [
  { queryId: "q1", index: 0, name: "a question", graph: GRAPH, edges: [] },
];

function render(): string {
  return renderToStaticMarkup(
    <ReactFlowProvider>
      <FlowDisplay
        turns={turns}
        selectedNodeId={null}
        focusedQueryId="q1"
        onSelectNode={() => undefined}
      />
    </ReactFlowProvider>,
  );
}

describe("moving around the canvas", () => {
  it("offers a way to see the whole conversation and to change the zoom", () => {
    const markup = render();

    expect(markup).toContain("react-flow__controls-fitview");
    expect(markup).toContain("react-flow__controls-zoomin");
    expect(markup).toContain("react-flow__controls-zoomout");
  });

  it("offers no lock, which would have nothing to lock", () => {
    // Nodes are not draggable, connectable or selectable: selection belongs to
    // the panel, so one choice can drive every page. A button that toggles
    // those would toggle nothing.
    expect(render()).not.toContain("react-flow__controls-interactive");
  });
});
