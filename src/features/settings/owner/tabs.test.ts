/**
 * tabs.test.ts — the tab list.
 *
 * A tab id is not decoration: it selects which fetch the page runs and which
 * card renders. Which keys the page asks for, and whether every locale has them,
 * is locales.test.ts — one owner per question.
 */

import { describe, expect, it } from "bun:test";
import { at } from "@/lib/narrow";
import en from "@locales/en.json";
import type { Translate } from "./labels";
import { OWNER_TABS, ownerTabs } from "./tabs";

/** Dot-path lookup against the English messages, the way the provider does it. */
function resolve(messages: unknown, key: string): string | undefined {
  let node: unknown = messages;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
}

const t: Translate = (key) => resolve(en, key) ?? key;

describe("OWNER_TABS", () => {
  it("lists the seven tabs in the order the page shows them", () => {
    expect(OWNER_TABS.map((tab) => tab.id)).toEqual([
      "system",
      "infrastructure",
      "features",
      "scaling",
      "monitoring",
      "users",
      "models",
    ]);
  });

  it("gives every tab a distinct id", () => {
    // A duplicate id would render two tabs that open the same card.
    const ids = OWNER_TABS.map((tab) => tab.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every tab an icon, because the bar is icons plus labels", () => {
    for (const tab of OWNER_TABS) expect(tab.icon.length).toBeGreaterThan(0);
  });

  it("resolves every tab's label through the locale", () => {
    const labels = ownerTabs(t);
    expect(labels.map((tab) => tab.label)).toEqual([
      "System",
      "Infrastructure",
      "Features",
      "Scaling",
      "Monitoring",
      "Users & Roles",
      "Models",
    ]);
  });

  it("names a label key the English locale has", () => {
    // The tabs state their keys as data, so the page's key scan cannot see them;
    // without this a renamed tab key renders as its own path.
    for (const tab of OWNER_TABS) expect(resolve(en, tab.labelKey)).toBeTypeOf("string");
  });

  it("passes the label through the translate function it is given", () => {
    // The language can change without a remount, so the label cannot be baked
    // into the tab list at module load.
    const shout: Translate = (key) => key.toUpperCase();
    expect(at(ownerTabs(shout)).label).toBe("SETTINGS.OWNER.TABS.SYSTEM");
  });
});
