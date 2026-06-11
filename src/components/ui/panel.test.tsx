/**
 * panel.test.tsx — the surface every framed block of the application sits on.
 *
 * The panel is the app's one card: the import page, the settings sections and
 * the empty states all sit on it, so its surface is a contract rather than a
 * decoration. It is pinned here for two reasons.
 *
 * First, the border. A panel that draws its own border with `border-foreground`
 * reads as a heavy outline in the dark theme, where foreground is nearly white,
 * and the panel stops looking like part of the application. The surface is
 * therefore drawn with the `border` token, at the same strength the rest of the
 * application uses for a frame.
 *
 * Second, the eyebrow. The uppercase label above a panel title is the app's
 * `eyebrow` utility, which every other feature already uses (the sidebar
 * sections, the landing columns). A panel that spells the label out in its own
 * classes is a second definition of the same idea, and the two drift apart.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Panel, PanelBody, PanelEyebrow, PanelFooter, PanelHeader, PanelTitle } from "./panel";

/** The class attribute of the first element in the rendered markup. */
function firstClass(html: string): string {
  const match = html.match(/class="([^"]*)"/);
  if (!match?.[1]) throw new Error(`no class attribute in ${html}`);
  return match[1];
}

describe("Panel", () => {
  it("is framed with the border token, not with the foreground colour", () => {
    const html = renderToStaticMarkup(<Panel>content</Panel>);
    const classes = firstClass(html);
    expect(classes).toContain("border-border");
    expect(classes).not.toContain("border-foreground");
  });

  it("keeps one surface for the whole application", () => {
    const classes = firstClass(renderToStaticMarkup(<Panel>content</Panel>));
    // The background token, not a raw colour and not a palette step.
    expect(classes).toContain("bg-background_alt");
    expect(classes).not.toMatch(/bg-(gray|zinc|neutral|slate)-/);
  });

  it("renders its children", () => {
    const html = renderToStaticMarkup(<Panel>the content</Panel>);
    expect(html).toContain("the content");
  });
});

describe("PanelEyebrow", () => {
  it("uses the shared eyebrow utility instead of spelling the style out", () => {
    const classes = firstClass(renderToStaticMarkup(<PanelEyebrow>01 / Source</PanelEyebrow>));
    expect(classes).toContain("eyebrow");
    expect(classes).not.toContain("uppercase");
  });

  it("carries the label it is given", () => {
    const html = renderToStaticMarkup(<PanelEyebrow>01 / Source</PanelEyebrow>);
    expect(html).toContain("01 / Source");
  });
});

describe("PanelTitle", () => {
  it("is written in the primary text colour", () => {
    const classes = firstClass(renderToStaticMarkup(<PanelTitle>Upload Files</PanelTitle>));
    expect(classes).toContain("text-primary");
  });
});

describe("the panel parts", () => {
  it("stack the header, the body and the footer without a layout of their own", () => {
    // The parts are structure, not style: a caller that needs a different
    // arrangement should compose the parts, not restyle them.
    for (const html of [
      renderToStaticMarkup(<PanelHeader>header</PanelHeader>),
      renderToStaticMarkup(<PanelBody>body</PanelBody>),
      renderToStaticMarkup(<PanelFooter>footer</PanelFooter>),
    ]) {
      expect(firstClass(html)).toContain("flex");
    }
  });
});

describe("PanelHeader", () => {
  it("carries the label, the title and the action it is given", () => {
    const html = renderToStaticMarkup(
      <PanelHeader
        eyebrow="01 / Source"
        title="Upload Files"
        action={{ label: "Analyse", onClick: () => {} }}
      />,
    );
    expect(html).toContain("01 / Source");
    expect(html).toContain("Upload Files");
    expect(html).toContain("Analyse");
  });

  it("draws the action with the shared button", () => {
    const html = renderToStaticMarkup(
      <PanelHeader title="General" action={{ label: "Refresh", onClick: () => {} }} />,
    );
    expect(html).toContain("<button");
    expect(html).toContain("Refresh");
  });

  it("draws the icon in a tile the caller colours", () => {
    // The tile is the one place a panel says what kind of panel it is, so the
    // tile takes no colour of its own — the caller names it.
    const html = renderToStaticMarkup(
      <PanelHeader icon={<span>glyph</span>} iconClassName="bg-accent" title="General" />,
    );
    expect(html).toContain("bg-accent");
    expect(html).toContain("glyph");
  });
});
