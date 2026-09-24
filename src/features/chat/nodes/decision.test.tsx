/**
 * decision.test.tsx — one node of the flow view.
 *
 * A turn that can run more than one tool draws a path rather than a single
 * branch, and the reader has to be able to follow it: the node says which
 * step of the path the walk reached it on, so two lit branches read as one
 * walk rather than as two turns.
 *
 * Nothing is invented: the node the walk started at has no step, because
 * nothing reached it.
 */
import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ReactFlowProvider } from "@xyflow/react";
import type { NodeData } from "@/lib/flow-nodes";
import DecisionNode from "./decision";

function render(data: NodeData): string {
  // The node's handles live in the flow canvas, so the canvas's provider is
  // what the node is rendered inside. The id is the canvas's own, namespaced by
  // turn — which is what the panel compares against to light one node.
  return renderToStaticMarkup(
    <ReactFlowProvider>
      <DecisionNode id="0:query" data={data} />
    </ReactFlowProvider>,
  );
}

describe("the node of the flow view", () => {
  it("says which step of the path reached it", () => {
    const markup = render({ text: "Search", hop: 2, originalId: "query" });

    expect(markup).toContain('data-hop="2"');
  });

  it("shows no step for the node the walk started at", () => {
    const markup = render({ text: "Root", originalId: "root" });

    expect(markup).not.toContain("data-hop");
  });

  it("shows the name of the node either way", () => {
    expect(render({ text: "Search", hop: 2 })).toContain("Search");
  });
});
