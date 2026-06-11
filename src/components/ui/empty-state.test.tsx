/**
 * empty-state.test.tsx — what the application shows when there is nothing yet.
 *
 * Three places in the application have nothing to show: a workspace with no
 * data, a dashboard with no sources, and an owner page the reader may not
 * open. Each of them had drawn its own box, with its own border, its own
 * title colour and — in the owner page's case — a palette of greys that no
 * other surface in the application uses.
 *
 * The empty state is therefore one element: an optional icon, a title, an
 * optional explanation and an optional action. The steps of a longer
 * explanation are a separate element, so that a caller that has none does not
 * have to pass an empty list.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { EmptyState, EmptyStateSteps } from "./empty-state";

/** The class attribute of the first element in the rendered markup. */
function firstClass(html: string): string {
  const match = html.match(/class="([^"]*)"/);
  if (!match?.[1]) throw new Error(`no class attribute in ${html}`);
  return match[1];
}

describe("EmptyState", () => {
  it("states the title and the explanation", () => {
    const html = renderToStaticMarkup(
      <EmptyState title="Your workspace has no data yet" description="Import a first file." />,
    );
    expect(html).toContain("Your workspace has no data yet");
    expect(html).toContain("Import a first file.");
  });

  it("is drawn with the theme tokens, never with a palette of greys", () => {
    const classes = firstClass(
      renderToStaticMarkup(<EmptyState title="Nothing here" description="Yet." />),
    );
    expect(classes).not.toMatch(/(gray|zinc|neutral|slate)-/);
    expect(classes).toMatch(/border-[\w/]+/);
    expect(classes).toMatch(/text-[\w/]+/);
  });

  it("renders the action it is given", () => {
    const html = renderToStaticMarkup(
      <EmptyState title="Nothing here">
        <button type="button">Import your first data</button>
      </EmptyState>,
    );
    expect(html).toContain("Import your first data");
  });

  it("renders an icon only when one is given", () => {
    const withIcon = renderToStaticMarkup(
      <EmptyState title="Nothing here" icon={<span data-testid="icon" />} />,
    );
    expect(withIcon).toContain('data-testid="icon"');
    const withoutIcon = renderToStaticMarkup(<EmptyState title="Nothing here" />);
    expect(withoutIcon).not.toContain('data-testid="icon"');
  });
});

describe("EmptyStateSteps", () => {
  it("renders one numbered step per entry, in order", () => {
    // The words are chosen so that they cannot be found inside a class name:
    // "second" is a substring of `text-secondary`, which would make the order
    // assertion read the stylesheet rather than the content.
    const html = renderToStaticMarkup(<EmptyStateSteps items={["alpha", "beta", "gamma"]} />);
    expect(html.split("<li").length - 1).toBe(3);
    expect(html.indexOf("alpha")).toBeLessThan(html.indexOf("beta"));
    expect(html.indexOf("beta")).toBeLessThan(html.indexOf("gamma"));
  });

  it("is an ordered list, so the order is announced as an order", () => {
    const html = renderToStaticMarkup(<EmptyStateSteps items={["first", "second"]} />);
    expect(html).toContain("<ol");
  });
});
