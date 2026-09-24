/**
 * config-section-rail.test.tsx — the rail that names every panel.
 *
 * The rail is the owner's answer to "which part of this stack still needs me?".
 * It has to name every panel in the order they are stacked, mark the one being
 * read, and carry the same count of outstanding things the panel's own warning
 * card lists — a rail that said "ready" over a panel shouting about a missing
 * cluster URL would be worse than no rail at all.
 *
 * Rendered to static markup through the real LocalizationProvider, so a label
 * whose locale key does not exist fails here: `t` returns the dot-path, and a
 * raw "settings." string in the output is a defect.
 */

import { describe, expect, it } from "bun:test";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LocalizationProvider } from "@/contexts/localization-context";
import { CONFIG_SECTION_IDS, CONFIG_SECTION_META } from "./sections-meta";
import ConfigSectionRail, { type RailSection } from "./config-section-rail";

function markup(node: ReactNode): string {
  return renderToStaticMarkup(
    <LocalizationProvider initialLocale="en">{node}</LocalizationProvider>,
  );
}

function text(node: ReactNode): string {
  return markup(node)
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ");
}

/** Every section, with the counts the caller would pass. */
function sections(counts: Partial<Record<string, number>> = {}): RailSection[] {
  return CONFIG_SECTION_IDS.map((id) => ({
    id,
    label: CONFIG_SECTION_META[id].labelKey,
    icon: CONFIG_SECTION_META[id].icon,
    iconClassName: CONFIG_SECTION_META[id].iconClassName,
    issues: counts[id],
    savesSeparately: CONFIG_SECTION_META[id].savesSeparately,
  }));
}

describe("the configuration section rail", () => {
  it("names every panel, in the order they are stacked", () => {
    const html = text(
      <ConfigSectionRail sections={sections()} activeId="weaviate" onJump={() => {}} />,
    );
    const order = CONFIG_SECTION_IDS.map((id) => html.indexOf(CONFIG_SECTION_META[id].labelKey));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("marks the panel being read, and only that one", () => {
    const html = markup(
      <ConfigSectionRail sections={sections()} activeId="models" onJump={() => {}} />,
    );
    expect(html.split('aria-current="location"').length - 1).toBe(1);
    // The current chip is the models one, not whichever happens to render first.
    const current = html.slice(html.indexOf('aria-current="location"'));
    expect(current.slice(0, current.indexOf("</button>"))).toContain("settings.models.title");
  });

  it("counts what a panel still needs, and says so in words", () => {
    const html = markup(
      <ConfigSectionRail
        sections={sections({ weaviate: 2, storage: 0, models: 1 })}
        activeId="weaviate"
        onJump={() => {}}
      />,
    );
    expect(html).toContain("2 things need attention");
    expect(html).toContain("1 thing needs attention");
    expect(html).toContain("Nothing outstanding");
    // The count is drawn once as a number and once inside its spoken label.
    expect(html).toContain(">2</span>");
  });

  it("reports no status at all for a panel with nothing to validate", () => {
    // Agent and Presets have no validation to report. A muted dot there would
    // read as "not configured", which is a different and false statement.
    const html = markup(
      <ConfigSectionRail sections={sections()} activeId="agent" onJump={() => {}} />,
    );
    expect(html).not.toContain("Nothing outstanding");
    expect(html).not.toContain("needs attention");
  });

  it("is a named navigation region, not a row of anonymous buttons", () => {
    const html = markup(
      <ConfigSectionRail sections={sections()} activeId="weaviate" onJump={() => {}} />,
    );
    expect(html).toContain("<nav");
    expect(html).toContain('aria-label="Configuration sections"');
    expect(html.split("<button").length - 1).toBe(CONFIG_SECTION_IDS.length);
  });

  it("rules off the panels that save on their own, once, before the first", () => {
    // A chip that looked like the others would promise the Save at the top
    // covers ERP and Deployment too. It does not: they write a record each.
    const html = markup(
      <ConfigSectionRail sections={sections()} activeId="weaviate" onJump={() => {}} />,
    );
    expect(html.split('role="separator"').length - 1).toBe(1);
    const rule = html.indexOf('role="separator"');
    expect(rule).toBeGreaterThan(html.indexOf("presets.title"));
    expect(rule).toBeLessThan(html.indexOf("settings.erp.title"));
    expect(html).toContain('aria-label="Saved separately"');
  });

  it("draws no rule when every panel belongs to the one stack", () => {
    const html = markup(
      <ConfigSectionRail
        sections={sections().filter((section) => !section.savesSeparately)}
        activeId="weaviate"
        onJump={() => {}}
      />,
    );
    expect(html).not.toContain('role="separator"');
  });

  it("resolves its own copy rather than printing key paths", () => {
    const html = text(
      <ConfigSectionRail sections={sections()} activeId="weaviate" onJump={() => {}} />,
    );
    expect(html).toContain("Jump to");
    expect(html).not.toContain("settings.rail");
  });
});
