/**
 * empty-workspace-guide.test.tsx — the tutorial a tenant with no data sees.
 *
 * Two things are worth pinning in markup: that the steps come from the list
 * (so reordering or dropping a step changes what renders), and that the call to
 * action is a real button rather than a link-shaped div. The handler itself
 * cannot run under a static render; the shape it is attached to can.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { EMPTY_WORKSPACE_STEPS, EmptyWorkspaceGuide } from "./empty-workspace-guide";

const html = renderToStaticMarkup(<EmptyWorkspaceGuide onImport={() => {}} />);
const count = (needle: string) => html.split(needle).length - 1;

describe("EmptyWorkspaceGuide", () => {
  it("renders one step per entry of the step list, in order", () => {
    expect(count("<li")).toBe(EMPTY_WORKSPACE_STEPS.length);
    const positions = EMPTY_WORKSPACE_STEPS.map((key) => html.indexOf(key));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it("explains what the workspace is for and what to do first", () => {
    expect(html).toContain("chat.emptyTitle");
    expect(html).toContain("chat.emptySubtitle");
  });

  it("offers the import page as the one call to action", () => {
    expect(html).toContain("chat.emptyCta");
    expect(html).toContain('type="button"');
    // Exactly one interactive element: a tutorial with three competing buttons
    // is the failure mode this replaces (chips that searched the web instead).
    expect(count("<button")).toBe(1);
  });
});
