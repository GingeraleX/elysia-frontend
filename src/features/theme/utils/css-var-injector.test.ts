import { describe, it, expect } from "bun:test";
import {
  applyComponents,
  applyLayout,
  componentCssVars,
  writeToCssVars,
  themeToCssVarMap,
  hexToHsl,
} from "./css-var-injector";
import { DEFAULT_THEME } from "./theme-defaults";
import { packageRoot, readSource } from "../../../../tests/support/source-scan";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * A document root that records what the injector tells it.
 *
 * The injector is the only thing that knows how the theme reaches the
 * browser, so the assertions read what it published rather than what the
 * browser would do with it.
 */
function recordingRoot(): { root: HTMLElement; vars: Map<string, string> } {
  const vars = new Map<string, string>();
  const root = {
    style: {
      setProperty: (name: string, value: string) => {
        vars.set(name, value);
      },
    },
    setAttribute: () => {},
    classList: { toggle: () => {} },
  } as unknown as HTMLElement;
  return { root, vars };
}

describe("cssVarInjector", () => {
  describe("themeToCssVarMap", () => {
    // The map emits the shadcn-style variable names as HSL triples; the earlier
    // `--color-*`/`--font-*` names this file asserted no longer exist in the
    // implementation, so the assertions follow the contract the app actually uses.
    it("derives the accent and ring variables from the brand colour", () => {
      const vars = themeToCssVarMap(DEFAULT_THEME);
      expect(vars["--accent"]).toBe(hexToHsl(DEFAULT_THEME.colors.brand));
      expect(vars["--ring"]).toBe(hexToHsl(DEFAULT_THEME.colors.brand));
      expect(vars["--highlight"]).toBe(hexToHsl(DEFAULT_THEME.colors.accent));
      expect(vars["--radius"]).toBe(`${DEFAULT_THEME.layout.borderRadiusBase}px`);
    });

    it("emits every core variable the theme layer consumes", () => {
      const vars = themeToCssVarMap(DEFAULT_THEME);
      const expected = [
        "--accent",
        "--background",
        "--foreground",
        "--border",
        "--primary",
        "--secondary",
        "--muted",
        "--destructive",
        "--ring",
        "--card",
        "--popover",
        "--radius",
      ];
      for (const key of expected) {
        expect(key in vars).toBe(true);
      }
    });
  });

  describe("writeToCssVars", () => {
    it("should not throw when called in a non-browser environment (SSR guard)", () => {
      // In bun:test there is no document — function should return silently
      expect(() => writeToCssVars(DEFAULT_THEME)).not.toThrow();
    });
  });
});

describe("the spacing of the sidebar rows", () => {
  it("publishes the spacing as the gap between the rows", () => {
    // The slider used to size the rows from the inside: it was the padding
    // each row was drawn with, so moving it changed the rows' height instead
    // of the space between them.
    const { root, vars } = recordingRoot();
    applyLayout({ ...DEFAULT_THEME.layout, sidebarRowSpacingPx: 10 }, root);
    expect(vars.get("--sidebar-row-gap")).toBe("10px");
  });

  it("no longer publishes a padding for the rows", () => {
    const { root, vars } = recordingRoot();
    applyLayout(DEFAULT_THEME.layout, root);
    expect(vars.get("--sidebar-row-pad")).toBeUndefined();
  });

  it("is read by the sidebar's menu, where the rows stand", () => {
    // A variable nobody reads moves a number and nothing else, so the menu
    // that holds the rows has to ask for it.
    const menu = readSource("src/components/ui/sidebar.tsx");
    expect(menu).toContain("var(--sidebar-row-gap");
  });

  it("leaves the rows themselves at a fixed height", () => {
    // The rows' own padding is no longer the theme's business: a row that
    // grew with the slider was the complaint.
    expect(readSource("src/components/ui/sidebar.tsx")).not.toContain("--sidebar-row-pad");
    expect(readSource("src/components/navigation/enviria-nav-row.tsx")).not.toContain(
      "--sidebar-row-pad",
    );
  });
});

describe("the relief of the neumorphic style", () => {
  /** The lightness of an "h s% l%" triple. */
  function lightness(hsl: string): number {
    const parts = hsl.match(/^(\d+)\s+(\d+)%\s+(\d+)%$/);
    if (!parts) throw new Error(`not an hsl triple: ${hsl}`);
    return Number(parts[3]);
  }

  /** The hue of an "h s% l%" triple. */
  function hue(hsl: string): string {
    return hsl.split(" ")[0] ?? "";
  }

  it("lifts and sinks the page's own background", () => {
    // A relief is carved out of the page, so both halves are the page's own
    // colour: one step lighter, one step darker.
    const vars = themeToCssVarMap(DEFAULT_THEME);
    const background = lightness(vars["--background"] ?? "");
    expect(lightness(vars["--surface-lift"] ?? "")).toBeGreaterThan(background);
    expect(lightness(vars["--surface-sink"] ?? "")).toBeLessThan(background);
  });

  it("keeps the hue of the page, so the relief is not a hole in the theme", () => {
    const vars = themeToCssVarMap(DEFAULT_THEME);
    expect(hue(vars["--surface-lift"] ?? "")).toBe(hue(vars["--background"] ?? ""));
    expect(hue(vars["--surface-sink"] ?? "")).toBe(hue(vars["--background"] ?? ""));
  });

  it("sinks the light palette's page as well", () => {
    // A white page has nothing above it, so the light theme leans on the
    // shaded edge; it still has to be a shadow and not the page itself.
    const light = themeToCssVarMap({
      ...DEFAULT_THEME,
      colors: { ...DEFAULT_THEME.colors, mode: "light" },
    });
    expect(lightness(light["--surface-sink"] ?? "")).toBeLessThan(
      lightness(light["--background"] ?? ""),
    );
  });

  it("draws both halves of the relief, scaled by the relief itself", () => {
    // The relief has its own slider, so the stylesheet reads the relief's two
    // factors and not the elevation factor the drop shadow uses.
    const stylesheet = readFileSync(join(packageRoot, "app/globals.css"), "utf8");
    expect(stylesheet).toContain('[data-card-style="soft"]');
    expect(stylesheet).toContain("var(--surface-lift)");
    expect(stylesheet).toContain("var(--surface-sink)");
    expect(stylesheet).toContain("var(--card-relief)");
    expect(stylesheet).toContain("var(--card-relief-depth)");
  });

  it("reaches the buttons", () => {
    const stylesheet = readFileSync(join(packageRoot, "app/globals.css"), "utf8");
    expect(stylesheet).toContain('[data-card-style="soft"] .elevated-surface');
  });

  it("publishes both halves of the relief to the browser", () => {
    // The stylesheet reads these two variables, so the injector that writes to
    // the document root is the one that has to publish them — the map is only
    // a description of the palette.
    const globals = globalThis as unknown as { document?: unknown };
    const previous = globals.document;
    const { root, vars } = recordingRoot();
    const body = { style: { setProperty: () => {}, removeProperty: () => {} } };
    globals.document = {
      documentElement: root,
      body,
      head: { appendChild: () => {} },
      getElementById: () => null,
      createElement: () => ({ id: "", rel: "", href: "" }),
    };
    try {
      writeToCssVars(DEFAULT_THEME);
    } finally {
      globals.document = previous;
    }
    const background = lightness(vars.get("--background") ?? "");
    expect(lightness(vars.get("--surface-lift") ?? "")).toBeGreaterThan(background);
    expect(lightness(vars.get("--surface-sink") ?? "")).toBeLessThan(background);
  });

  it("leaves the elevated style's own shadow alone", () => {
    // The two styles are separate doors: a tenant who picked the drop shadow
    // keeps it, shadow and all.
    const stylesheet = readFileSync(join(packageRoot, "app/globals.css"), "utf8");
    const elevated = stylesheet.slice(
      stylesheet.indexOf('[data-card-style="elevated"] {'),
      stylesheet.indexOf('[data-card-style="soft"] {'),
    );
    expect(elevated).toContain("rgba(0, 0, 0");
  });
});

describe("the relief the neumorphic style draws", () => {
  /** The two factors the relief slider's value asks for. */
  function reliefOf(intensity: number): { signed?: string; depth?: string } {
    const vars = componentCssVars({
      ...DEFAULT_THEME.components,
      cardReliefIntensity: intensity,
    });
    return { signed: vars["--card-relief"], depth: vars["--card-relief-depth"] };
  }

  /** The stylesheet's own block for the neumorphic style. */
  function softBlock(): string {
    const stylesheet = readFileSync(join(packageRoot, "app/globals.css"), "utf8");
    return stylesheet.slice(
      stylesheet.indexOf('[data-card-style="soft"] {'),
      stylesheet.indexOf('[data-card-style="outlined"]'),
    );
  }

  it("reads the slider's value as a signed factor", () => {
    // The slider is bipolar: a positive relief carves the surface out of the
    // page, a negative one presses it into the page, and the middle of the
    // scale is the flat surface between the two.
    expect(reliefOf(10).signed).toBe("1");
    expect(reliefOf(0).signed).toBe("0");
    expect(reliefOf(-10).signed).toBe("-1");
  });

  it("keeps the blur's factor positive whatever the sign of the relief", () => {
    // A blur cannot be negative: a pressed relief is as deep as a raised one,
    // only the other way round.
    expect(reliefOf(-10).depth).toBe("1");
    expect(reliefOf(0).depth).toBe("0");
    expect(reliefOf(6).depth).toBe("0.6");
  });

  it("holds a value outside the scale inside it", () => {
    expect(reliefOf(99).signed).toBe("1");
    expect(reliefOf(-99).signed).toBe("-1");
  });

  it("swaps the lit and the shaded edge when the relief is pressed in", () => {
    // The lit shadow sits at the opposite of the signed factor, so a negative
    // relief puts the lit edge at the bottom right and the shaded one at the
    // top left: the surface reads as pressed into the page.
    const soft = softBlock();
    expect(soft).toContain("calc(-6px * var(--card-relief))");
    expect(soft).toContain("calc(6px * var(--card-relief))");
  });

  it("does not take the elevation intensity for its depth", () => {
    // The two rows are separate doors: the drop shadow keeps its own slider,
    // and the neumorphic relief has one of its own.
    expect(softBlock()).not.toContain("var(--card-elevation)");
  });

  it("publishes the relief on the document root", () => {
    const { root, vars } = recordingRoot();
    applyComponents({ ...DEFAULT_THEME.components, cardReliefIntensity: -5 }, root);
    expect(vars.get("--card-relief")).toBe("-0.5");
    expect(vars.get("--card-relief-depth")).toBe("0.5");
  });
});

describe("the elevation of the theme", () => {
  /** The elevation factor the slider's value asks for. */
  function factorOf(intensity: number): string | undefined {
    return componentCssVars({
      ...DEFAULT_THEME.components,
      cardElevationIntensity: intensity,
    })["--card-elevation"];
  }

  it("reads the slider's value as the shadow's factor", () => {
    // 0 is flat, the neutral intensity is the shadow the application has
    // always had, and the top of the slider is twice that depth.
    expect(factorOf(0)).toBe("0");
    expect(factorOf(50)).toBe("1");
    expect(factorOf(100)).toBe("2");
  });

  it("keeps the shadow of the application for a value nobody set", () => {
    // A theme saved before the slider existed carries no intensity; the
    // shadow it used to have is the one it must keep.
    expect(factorOf(Number.NaN)).toBe("1");
  });

  it("publishes the elevation on the document root", () => {
    // The slider used to write its value into the theme and stop there: the
    // stylesheet read a variable nobody set, so the shadow never moved.
    const { root, vars } = recordingRoot();
    applyComponents({ ...DEFAULT_THEME.components, cardElevationIntensity: 80 }, root);
    expect(vars.get("--card-elevation")).toBe("1.6");
  });

  it("publishes the radius the buttons are drawn with", () => {
    const vars = componentCssVars({
      ...DEFAULT_THEME.components,
      buttonRoundness: "pill",
    });
    expect(vars["--btn-radius"]).toBe("9999px");
  });

  it("is read by the stylesheet that draws the shadow", () => {
    // The injector writes the variable and the stylesheet multiplies its
    // lengths by it: a rename on one side alone is a slider that moves a
    // number and nothing else.
    const stylesheet = readFileSync(join(packageRoot, "app/globals.css"), "utf8");
    expect(stylesheet).toContain("var(--card-elevation)");
  });

  it("reaches the buttons", () => {
    // The kit button draws its radius from a variable, so the rule that
    // matched the rounded cards never matched it: a button carries the
    // marker instead, and the marker is the stylesheet's to honour.
    const stylesheet = readFileSync(join(packageRoot, "app/globals.css"), "utf8");
    expect(stylesheet).toContain(".elevated-surface");
    expect(readSource("src/components/ui/button.tsx")).toContain("elevated-surface");
  });
});
