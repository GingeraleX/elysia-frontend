/**
 * heading-scale.test.ts — the tenant's heading scale is a default, not a veto.
 *
 * The typography settings publish `--h1-size … --h6-size`, and globals.css
 * applies them to h1…h6. Those rules used to sit outside any cascade layer,
 * and unlayered CSS outranks every layered rule — including Tailwind's own
 * utilities and the typography plugin's `prose-headings:` variants. Every
 * heading that asked for a size was therefore ignored: a source card asked for
 * `text-sm` and rendered at the h1 scale (39px at the default 16px body with
 * a 1.25 ratio), and a model's markdown heading ignored its `text-xl`.
 *
 * The invariant is pinned by reading the stylesheet rather than rendering a
 * page: the symptom needs a live browser, a tenant and a theme, while the
 * cause is a property of the file that the gate can check on every commit.
 */

import { describe, expect, it } from "bun:test";

interface LayerBlock {
  /** The layer's name — "base", "components", "utilities". */
  name: string;
  /** Where the block starts in the file. */
  start: number;
  /** Where the block ends in the file. */
  end: number;
  /** The block's contents. */
  body: string;
}

/**
 * The `@layer <name> { … }` blocks of a stylesheet.
 *
 * Brace-matched by hand: this is a plain stylesheet, and a CSS parser would be
 * a dependency bought for one assertion.
 */
function layerBlocks(css: string): LayerBlock[] {
  const blocks: LayerBlock[] = [];
  const pattern = /@layer\s+([A-Za-z0-9_,\s-]+?)\s*\{/g;
  let match: RegExpExecArray | null = pattern.exec(css);
  while (match !== null) {
    const start = match.index;
    const open = start + match[0].length;
    let depth = 1;
    let cursor = open;
    while (cursor < css.length && depth > 0) {
      if (css[cursor] === "{") depth += 1;
      else if (css[cursor] === "}") depth -= 1;
      cursor += 1;
    }
    blocks.push({
      name: match[1]?.trim() ?? "",
      start,
      end: cursor,
      body: css.slice(open, cursor - 1),
    });
    match = pattern.exec(css);
  }
  return blocks;
}

/** The stylesheet with every layer block cut out — what is left is unlayered. */
function unlayered(css: string, blocks: readonly LayerBlock[]): string {
  return [...blocks]
    .sort((a, b) => b.start - a.start)
    .reduce((rest, block) => rest.slice(0, block.start) + rest.slice(block.end), css);
}

const css = await Bun.file(new URL("../../../../app/globals.css", import.meta.url)).text();
const blocks = layerBlocks(css);
const base = blocks
  .filter((block) => block.name === "base")
  .map((block) => block.body)
  .join("\n");

describe("the theme's heading scale", () => {
  it("is applied inside the base layer, so a utility can override it", () => {
    // The base layer is the only one a Tailwind utility outranks, so a heading
    // that asks for a size gets it — and a heading that asks for nothing keeps
    // the tenant's scale.
    for (const level of ["h1", "h2", "h3", "h4", "h5", "h6"]) {
      expect(base).toMatch(new RegExp(`\\b${level}\\s*\\{[^}]*font-size`));
    }
  });

  it("leaves no heading rule outside a layer", () => {
    // An unlayered rule outranks every layered one, which is what made the
    // scale override the components that ask for their own size.
    expect(unlayered(css, blocks)).not.toMatch(/\bh[1-6]\s*\{/);
  });

  it("still reads the size the tenant's typography settings publish", () => {
    expect(base).toMatch(/font-size:\s*var\(--h1-size/);
    expect(base).toMatch(/font-size:\s*var\(--h6-size/);
  });
});
