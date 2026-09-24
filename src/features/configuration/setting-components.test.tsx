/**
 * setting-components.test.tsx — the settings rows keep their two-column shape.
 *
 * Every settings row in the configuration panel is a `SettingItem` holding a
 * `SettingTitle` beside its control, and the title column is sized by a
 * Tailwind utility. Tailwind v3 had no `flex-<number>` utility, so the
 * `flex-0` in that class list was not a class at all: it was dropped from the
 * stylesheet and the column was sized by its width alone. Tailwind v4 compiles
 * `flex-0` to `flex: 0`, whose `flex-basis: 0%` outranks the width — the
 * column collapsed to the width of its longest word, so every label and every
 * description wrapped over several lines down the left edge of the panel.
 *
 * The rule is pinned by compiling the classes the component really renders
 * through the project's own Tailwind, because the defect is the interaction
 * between a class string and the framework version: only the compiled CSS
 * knows that the width was overridden. A string match on `flex-0` alone would
 * have passed while the column was still collapsing.
 */

import { describe, expect, it } from "bun:test";
import { Glob } from "bun";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { SettingTitle } from "./setting-components";

/** The frontend package root, where `tailwindcss` and the theme live. */
const root = join(import.meta.dir, "../../..");

/**
 * Compile a class list with the project's Tailwind and return the CSS.
 *
 * The probe is written inside the package so `@import "tailwindcss"` resolves
 * the same way the application build resolves it, and `source(none)` keeps the
 * scan to the classes under test.
 */
async function compileClasses(classes: string): Promise<string> {
  const dir = join(root, ".tailwind-flex-probe");
  mkdirSync(dir, { recursive: true });
  try {
    writeFileSync(
      join(dir, "probe.css"),
      `@import "tailwindcss" source(none);\n@source "./probe.html";\n`,
    );
    writeFileSync(join(dir, "probe.html"), `<div class="${classes}"></div>\n`);
    const result = await postcss([tailwind()]).process(
      readFileSync(join(dir, "probe.css"), "utf8"),
      { from: join(dir, "probe.css") },
    );
    return result.css;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * The flex basis a `flex` shorthand implies, per the CSS flexbox shorthand:
 * a single number sets `flex-basis: 0%`, `none`/`auto` set `auto`, and an
 * explicit basis is used as written.
 */
function basisFromShorthand(value: string): string | null {
  const parts = value.trim().split(/\s+/);
  const first = parts[0] ?? "";
  if (parts.length === 1) {
    if (first === "none" || first === "auto" || first === "initial") return "auto";
    if (/^\d*\.?\d+$/.test(first)) return "0%";
    return null;
  }
  const second = parts[1];
  if (second === undefined) return null;
  if (parts.length === 2) {
    // `<grow> <shrink>` leaves the basis at 0%; `<grow> <basis>` sets it.
    return /^\d*\.?\d+$/.test(second) ? "0%" : second;
  }
  return parts[2] ?? null;
}

/**
 * The basis the compiled CSS leaves on the element, or `null` when nothing
 * sets one. The last declaration wins, as it does in the cascade.
 */
function flexBasisOf(css: string): string | null {
  let basis: string | null = null;
  for (const match of css.matchAll(/(?:^|[;{\s])(flex|flex-basis):\s*([^;}]+)/g)) {
    const property = match[1];
    const value = match[2];
    if (property === undefined || value === undefined) continue;
    const resolved = property === "flex-basis" ? value : basisFromShorthand(value);
    if (resolved !== null) basis = resolved;
  }
  return basis;
}

/** The class list of the title column, as the browser receives it. */
function titleClasses(): string {
  const html = renderToStaticMarkup(
    <SettingTitle title="Language" description="The interface language." />,
  );
  const match = html.match(/class="([^"]*)"/);
  const classes = match?.[1];
  if (!classes) throw new Error(`no class attribute in ${html}`);
  return classes;
}

/**
 * The source with its comments removed.
 *
 * Comments are where the class is explained, so scanning them would report
 * the explanation as the offence. Strings are kept: a `//` inside one (a URL)
 * must not start a comment.
 */
function withoutComments(text: string): string {
  return text.replace(
    /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g,
    (match, string) => (string ? string : ""),
  );
}

describe("the settings title column", () => {
  it("is sized by its width, not by a zero flex basis", async () => {
    // The defect: `flex: 0` sets `flex-basis: 0%`, which outranks the width
    // and leaves the column as narrow as its longest word.
    const css = await compileClasses(titleClasses());
    expect(flexBasisOf(css)).not.toBe("0%");
  });

  it("still takes a third of the row", async () => {
    const css = await compileClasses(titleClasses());
    expect(css).toMatch(/width:\s*calc\(\s*1\s*\/\s*3\s*\*\s*100%\s*\)/);
  });

  it("keeps the label above its description in the same column", () => {
    // The two-column row is the shape every settings section is built from:
    // a label with its description in the title column, the control beside it.
    const html = renderToStaticMarkup(
      <SettingTitle title="Language" description="The interface language." />,
    );
    expect(html).toContain("Language");
    expect(html).toContain("The interface language.");
    expect(html.indexOf("Language")).toBeLessThan(html.indexOf("The interface language."));
  });
});

describe("the v4-only flex-0 utility", () => {
  it("is used by no source file", async () => {
    // Tailwind v3 dropped the class, so a `flex-0` in the sources is a
    // v3-era intent ("do not grow") that v4 silently reinterprets as
    // "collapse to a zero basis". `grow-0` says the same thing without
    // changing the basis.
    const offenders: string[] = [];
    for (const dir of ["app", "src"]) {
      for (const rel of new Glob(`**/*.{tsx,ts}`).scanSync(dir)) {
        if (rel.includes("node_modules") || rel.includes(".next")) continue;
        // Test sources name the class on purpose, to pin it.
        if (/\.test\.[jt]sx?$/.test(rel)) continue;
        const text = await Bun.file(`${dir}/${rel}`).text();
        const code = withoutComments(text);
        const line = code.split("\n").findIndex((l) => /(?<![\w-])flex-0(?![\w-])/.test(l));
        if (line !== -1) offenders.push(`${dir}/${rel}:${line + 1}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
