/**
 * user-profile.test.ts — where the floating account bubble sits.
 *
 * The default layout shows a circular profile bubble over every page (the
 * DesktopAccountEntry, desktop only). It is pinned to a viewport corner, so two
 * things have to agree: the corner it sits in, and the direction its dropdown
 * opens. A bubble at the bottom must open its menu upward or the menu renders
 * off the bottom edge. The inline avatar in the mobile top bar is the opposite
 * case — it sits at the top and must keep opening downward — and mobile is left
 * alone by this move.
 *
 * There is no DOM in the runner and the component pulls five providers, so this
 * reads the source (comments stripped) the way app-shell.test.ts does, rather
 * than rendering the whole stack to assert a corner.
 */

import { describe, expect, it } from "bun:test";
import { readSource, withoutComments } from "../../../tests/support/source-scan";

const code = withoutComments(readSource("src/features/auth/user-profile.tsx"));

/** The `menuPosition` assignment, isolated from the rest of the component. */
function menuPositionExpression(): string {
  const start = code.indexOf("const menuPosition");
  expect(start).toBeGreaterThanOrEqual(0);
  return code.slice(start, code.indexOf(";", start));
}

describe("the floating desktop account bubble", () => {
  it("is pinned to the bottom-right corner, not the top", () => {
    expect(code).toContain("fixed bottom-4 right-4");
    expect(code).not.toContain("fixed top-4 right-4");
  });

  it("opens its menu upward, while the inline header menu still opens down", () => {
    const menu = menuPositionExpression();
    const inlineGuard = menu.indexOf("inline");
    const opensDown = menu.indexOf("top-11");
    const opensUp = menu.indexOf("bottom-11");

    // The inline branch is the consequent (opens down, for the top bar); the
    // floating non-inline branch is the alternate (opens up, for the bottom).
    expect(inlineGuard).toBeGreaterThanOrEqual(0);
    expect(opensDown).toBeGreaterThan(inlineGuard);
    expect(opensUp).toBeGreaterThan(opensDown);
  });

  it("leaves the inline mobile avatar in flow, not fixed to a corner", () => {
    expect(code).toContain('inline ? "relative"');
  });
});

/**
 * The card itself: a glass popover with an icon strip. The strip's buttons
 * carry no visible label, so the tooltip IS the label — and a tooltip written
 * into the markup in English is a label nine of the ten languages cannot read.
 * The old card said "Dark mode → Light" and "Switch to light mode" in every
 * language at once; the copy now lives in the bundles (the chrome family in
 * locale-bundles.test.ts pins its completeness).
 */
describe("the profile card", () => {
  it("is a glass panel, not an opaque foreground box", () => {
    expect(code).toContain("surface-glass");
    expect(code).toContain("backdrop-blur");
    expect(code).not.toContain("bg-foreground border");
  });

  it("names the theme switch in the reader's language", () => {
    expect(code).toContain('"nav.themeToLight"');
    expect(code).toContain('"nav.themeToDark"');
    expect(code).not.toContain("Switch to");
    expect(code).not.toContain("MODE_LABELS");
  });

  it("keeps the gear's route to the profile settings", () => {
    expect(code).toContain('changePage("settings", { section: "profile" })');
  });

  it("offers the gear only in the Enviria layout, where the sidebar has no row", () => {
    // The classic layout reaches Settings through its own row below Data, so
    // the card must not keep a second door to the same room.
    expect(code).toContain('const showSettingsGear = theme.layout.layoutPreset === "enviria"');
    expect(code).toContain("{user && showSettingsGear && (");
  });
});
