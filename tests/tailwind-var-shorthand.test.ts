/**
 * Tailwind v4 removed the `-[--var]` arbitrary-value shorthand: a class like
 * `w-[--sidebar-width]` no longer resolves to `var(--sidebar-width)`, it emits
 * nothing at all. The ui/sidebar.tsx copy came from a pre-v4 shadcn bundle, so
 * after the Phase 2 dependency jump the sidebar collapsed to zero width and
 * every page lost its centering/scaling rules against the open/close state —
 * one of the reported layout regressions.
 *
 * The rule is pinned by scanning the sources rather than rendering a page:
 * it is a property of class strings, the affected components need a live
 * browser and a theme to show at all, and the gate must catch a reintroduction
 * (e.g. pasting old shadcn snippets back in) without booting anything.
 */
import { describe, expect, it } from "bun:test";
import { Glob } from "bun";

// Tailwind arbitrary value whose bracket content starts with `--` — the dead
// shorthand — as opposed to the required `[var(--…)]` form.
const deadShorthand = /[\w-]+-\[\s*--[A-Za-z0-9_-]+\s*\]/;

describe("Tailwind v4 CSS-variable arbitrary values", () => {
  it("no source file uses the removed [---var] shorthand", async () => {
    // Scoped to the trees whose class strings actually render. Test sources
    // may name the dead form on purpose (bite proofs, this file's docblock).
    const offenders: string[] = [];
    for (const root of ["app", "src"]) {
      for (const rel of new Glob(`**/*.{tsx,ts}`).scanSync(root)) {
        if (rel.includes("node_modules") || rel.includes(".next")) continue;
        const file = Bun.file(`${root}/${rel}`);
        const text = await file.text();
        const line = text.split("\n").findIndex((l) => deadShorthand.test(l));
        if (line !== -1) offenders.push(`${root}/${rel}:${line + 1}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("the sidebar container still sizes itself from the sidebar width variable", async () => {
    // Guard the fix itself: the replacement must be the var() form, not a
    // hardcoded width, or the density presets lose their single source again.
    const text = await Bun.file("src/components/ui/sidebar.tsx").text();
    expect(text).toContain("w-[var(--sidebar-width)]");
    expect(text).not.toMatch(/w-\[\d+rem\][^\n]*bg-sidebar/);
  });
});
