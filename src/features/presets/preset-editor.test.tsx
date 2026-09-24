/**
 * preset-editor.test.tsx — the two surfaces of the preset editor.
 *
 * The canvas and the list are two ways of editing one model. These cases pin
 * the properties that make them one editor rather than two:
 *
 *  - the same change made on the canvas and in the list produces the same
 *    model;
 *  - a change made on the canvas is one step of the undo stack, like any
 *    other change;
 *  - the graph the canvas draws is the graph the model holds.
 *
 * And the fourth: the list stays usable without a pointer. Every control on
 * it is a form control, so the same graph can be shaped with a keyboard, and
 * the list is what these tests read.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ReactFlowProvider } from "@xyflow/react";

import type { PresetDraft } from "@/lib/api/presets";
import { commit, initialHistory, undo } from "@/lib/preset-history";
import { readSource, withoutComments } from "../../../tests/support/source-scan";
import { canvasEdit, type CanvasEvent } from "./preset-canvas-model";
import { listEdit, type ListAction } from "./preset-list";
import PresetCanvas from "./preset-canvas";
import PresetList from "./preset-list";
import PresetNode from "./preset-node";

/**
 * The graph the cases edit: a root, a branch under it, an answer under the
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

/**
 * Every gesture the two surfaces share.
 *
 * The canvas says it in the canvas's words and the list says it in the list's,
 * and the draft that comes out of the two has to be the same draft: one model,
 * two vocabularies. A gesture that is on the list and missing from the canvas
 * would leave the canvas unable to shape the graph the list can shape, so the
 * pair is written down once and every entry of it is compared.
 */
const SHARED: { name: string; canvas: CanvasEvent; list: ListAction }[] = [
  {
    name: "a node is added",
    canvas: { kind: "add", name: "Gather" },
    list: { kind: "add", name: "Gather" },
  },
  {
    name: "a node is renamed",
    canvas: { kind: "rename", id: "search", name: "Lookup" },
    list: { kind: "rename", id: "search", name: "Lookup" },
  },
  {
    name: "a node is made the root",
    canvas: { kind: "promote", id: "search" },
    list: { kind: "promote", id: "search" },
  },
  {
    name: "a node stops answering",
    canvas: { kind: "toggle", id: "answer" },
    list: { kind: "toggleBranch", id: "answer" },
  },
  {
    name: "a node is removed",
    canvas: { kind: "remove", id: "search" },
    list: { kind: "remove", id: "search" },
  },
  {
    name: "two nodes are joined",
    canvas: { kind: "connect", from: "root", to: "summarize" },
    list: { kind: "join", from: "root", to: "summarize" },
  },
  {
    name: "an edge is cut",
    canvas: { kind: "cut", index: 0 },
    list: { kind: "unjoin", index: 0 },
  },
];

describe("the two surfaces of the editor", () => {
  for (const { name, canvas, list } of SHARED) {
    it(`produce the same model when ${name}`, () => {
      expect(canvasEdit(DRAFT, canvas)).toEqual(listEdit(DRAFT, list));
    });
  }
});

describe("the undo stack", () => {
  it("covers a change made on the canvas", () => {
    const changed = canvasEdit(DRAFT, { kind: "connect", from: "root", to: "summarize" });

    const history = commit(initialHistory(DRAFT), changed);

    expect(history.past).toHaveLength(1);
    expect(undo(history).present).toEqual(DRAFT);
  });

  it("covers a change made in the list", () => {
    const changed = listEdit(DRAFT, { kind: "join", from: "root", to: "summarize" });

    const history = commit(initialHistory(DRAFT), changed);

    expect(history.past).toHaveLength(1);
    expect(undo(history).present).toEqual(DRAFT);
  });
});

describe("the node list", () => {
  const markup = renderToStaticMarkup(<PresetList draft={DRAFT} onChange={() => {}} />);

  it("names every node of the model", () => {
    expect(markup).toContain("Search");
    expect(markup).toContain("Summarize");
  });

  it("is made of form controls, so it works without a pointer", () => {
    // Every control on the list is a real control: an input to type into, a
    // button to press, a select to pick from. Nothing here needs a drag.
    expect(markup).toContain("<input");
    expect(markup).toContain("<button");
    expect(markup).toContain("<select");
  });

  it("offers a way to choose both ends of an edge", () => {
    // Joining is the one gesture that needs two names, and it is the one a
    // pointer cannot do on its own: both ends are picked from a menu.
    expect(markup.match(/<select/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
  });

  it("keeps its buttons out of any form", () => {
    const buttons = markup.match(/<button[^>]*>/g) ?? [];

    expect(buttons.length).toBeGreaterThan(0);
    for (const button of buttons) {
      expect(button).toContain('type="button"');
    }
  });
});

describe("the card of the canvas", () => {
  const markup = renderToStaticMarkup(
    <ReactFlowProvider>
      <PresetNode data={{ name: "Search", isRoot: false, isBranch: true }} />
    </ReactFlowProvider>,
  );

  it("shows the name of the node", () => {
    expect(markup).toContain("Search");
  });

  it("says the node asks the router", () => {
    // The copy comes from the bundles: with no provider the key itself is what
    // the card shows, and that is what makes "the copy is in the bundles"
    // assertable without a browser.
    expect(markup).toContain("presets.branch");
  });

  it("says the node answers the router", () => {
    const answer = renderToStaticMarkup(
      <ReactFlowProvider>
        <PresetNode data={{ name: "Answer", isRoot: false, isBranch: false }} />
      </ReactFlowProvider>,
    );

    expect(answer).toContain("presets.answer");
  });

  it("says which node the walk starts at", () => {
    const root = renderToStaticMarkup(
      <ReactFlowProvider>
        <PresetNode data={{ name: "Root", isRoot: true, isBranch: true }} />
      </ReactFlowProvider>,
    );

    expect(root).toContain("presets.root");
  });

  it("carries a control to rename the node and one to remove it", () => {
    // The canvas is not the only way to edit a graph, but a card that could
    // only be dragged would be a canvas with no keyboard at all.
    expect(markup).toContain("<input");
    expect(markup).toContain("<button");
  });

  it("carries a control to make the node the root", () => {
    // The graph has one root and choosing it is an edit of the model, so the
    // canvas offers it the way the list does.
    const card = renderToStaticMarkup(
      <ReactFlowProvider>
        <PresetNode data={{ name: "Search", isRoot: false, isBranch: true }} />
      </ReactFlowProvider>,
    );

    expect(card).toContain('aria-label="presets.makeRoot"');
  });

  it("carries a control to switch the node between asking and answering", () => {
    expect(markup).toContain('aria-label="presets.toggleRole"');
  });
});

describe("the canvas", () => {
  const markup = renderToStaticMarkup(<PresetCanvas draft={DRAFT} onChange={() => {}} />);

  it("draws the cards of the model", () => {
    expect(markup).toContain("Search");
    expect(markup).toContain("Summarize");
  });

  it("carries a control to add a node", () => {
    // The canvas is an authoring surface, not a viewer of one: a node that can
    // only be created in the list is a graph that has to be shaped in the list.
    // The name is typed into a box, and the node is added by a button — so
    // both have to be there, and each of them has to be the control it is.
    const inputs = markup.match(/<input[^>]*>/g) ?? [];
    const buttons = markup.match(/<button[^>]*>/g) ?? [];

    expect(inputs.some((input) => input.includes('aria-label="presets.addNode"'))).toBe(true);
    expect(buttons.some((button) => button.includes('aria-label="presets.addNode"'))).toBe(true);
  });
});

describe("the editor", () => {
  const source = withoutComments(readSource("src/features/presets/preset-editor.tsx"));

  it("offers the canvas", () => {
    expect(source).toContain("<PresetCanvas");
  });

  it("offers the list", () => {
    expect(source).toContain("<PresetList");
  });

  it("hands both surfaces the same draft", () => {
    // One model, two surfaces: both are given the draft the editor holds, and
    // both hand back a draft the editor commits.
    expect(source).toContain("draft={present}");
  });

  it("commits what a surface hands back", () => {
    expect(source).toMatch(/commit\(\(\)\s*=>\s*next\)/);
  });

  it("saves the graph the canvas draws", () => {
    // The graph the runtime traverses is the stored one, so the editor has to
    // save the model the canvas edits — not a picture of it.
    expect(source).toContain("present.nodes");
    expect(source).toContain("present.edges");
  });
});
