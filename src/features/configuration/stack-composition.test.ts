/**
 * stack-composition.test.ts — what the Configuration page is made of.
 *
 * ERP/CRM and Deployment were subpages of Settings until they became the last
 * two panels of this stack. Three things have to stay true after that move, and
 * none of them is visible in a type: the rail's order must be the order the
 * panels are actually stacked in, the boundary that says "these save on their
 * own" must sit before the first of them, and the old subpages must be gone from
 * the hub rather than left mounted beside the page that now contains them.
 *
 * The editor is read as source rather than rendered: it sits behind the session,
 * auth, toast and localization providers and a dozen fetches, so mounting it to
 * assert the order of eight wrappers would be a mock of the app rather than a
 * test of it. The order is a property of the file, and that is what is checked.
 */

import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { SETTINGS_SECTIONS } from "@/features/settings/sections";
import { CONFIG_SECTION_IDS, CONFIG_SECTION_META } from "./sections-meta";

const EDITOR = readFileSync("src/views/settings-page.tsx", "utf8");
const HUB = readFileSync("src/features/settings/settings-hub.tsx", "utf8");

/** The panels the editor wraps, in the order it wraps them. */
const STACKED = [...EDITOR.matchAll(/sectionElementId\("(\w+)"\)/g)].map((match) => match[1]);

describe("the configuration stack", () => {
  it("stacks the panels in the order the rail names them", () => {
    // The rail scrolls to a panel by id, so an editor that stacked them in a
    // different order would light the wrong chip and jump past its target.
    expect(STACKED).toEqual([...CONFIG_SECTION_IDS]);
  });

  it("ends with ERP/CRM and Deployment", () => {
    expect(STACKED.slice(-2)).toEqual(["integrations", "deployment"]);
    expect(CONFIG_SECTION_META.integrations.savesSeparately).toBe(true);
    expect(CONFIG_SECTION_META.deployment.savesSeparately).toBe(true);
  });

  it("mounts the owner panels themselves, not a second copy of them", () => {
    expect(EDITOR).toContain('from "../features/settings/owner/integrations-section"');
    expect(EDITOR).toContain('from "../features/settings/owner/deployment-section"');
    expect(EDITOR).toContain("<IntegrationsSection />");
    expect(EDITOR).toContain("<DeploymentSection />");
  });

  it("says they save on their own before the first of them", () => {
    const boundary = EDITOR.indexOf("settings.rail.separateHint");
    expect(boundary).toBeGreaterThan(EDITOR.indexOf('sectionElementId("presets")'));
    expect(boundary).toBeLessThan(EDITOR.indexOf('sectionElementId("integrations")'));
  });
});

describe("the settings hub after the move", () => {
  const mounted = [
    ...HUB.slice(HUB.indexOf("SECTION_COMPONENTS"), HUB.indexOf("export default")).matchAll(
      /^ {2}(\w+):/gm,
    ),
  ].map((match) => match[1]);

  it("mounts every registered subpage and nothing else", () => {
    expect(mounted.sort()).toEqual(SETTINGS_SECTIONS.map((section) => section.id).sort());
  });

  it("no longer mounts ERP or Deployment beside the page that holds them", () => {
    expect(mounted).not.toContain("integrations");
    expect(mounted).not.toContain("deployment");
  });
});
