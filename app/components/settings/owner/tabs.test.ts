/**
 * tabs.test.ts — the tab list, and every label the owner page asks for.
 *
 * A tab id is not decoration: it selects which fetch the page runs and which
 * card renders. The second half of this file exists because a missing locale
 * key does not throw — `t` returns the key path, so the page renders
 * "settings.owner.users.title" and looks like a bug in the component.
 */

import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import en from "@/locales/en.json";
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
    // The tabs state their keys as data, so the page's `t("…")` scan below
    // cannot see them; without this a renamed tab key renders as its path.
    for (const tab of OWNER_TABS) expect(resolve(en, tab.labelKey)).toBeTypeOf("string");
  });

  it("passes the label through the translate function it is given", () => {
    // The language can change without a remount, so the label cannot be baked
    // into the tab list at module load.
    const shout: Translate = (key) => key.toUpperCase();
    expect(ownerTabs(shout)[0].label).toBe("SETTINGS.OWNER.TABS.SYSTEM");
  });
});

describe("every label the owner page asks for", () => {
  /** The page, its sections and their rule modules, minus the tests. */
  const dir = import.meta.dir;
  const isSource = (name: string) =>
    /\.(ts|tsx)$/.test(name) && !name.endsWith(".test.ts") && !name.endsWith(".test.tsx");
  const sources = [
    ...readdirSync(dir)
      .filter(isSource)
      .map((name) => join(dir, name)),
    join(dir, "..", "owner-settings-component.tsx"),
  ];

  it("is a key the English locale actually has", () => {
    const asked = new Map<string, string>();
    for (const file of sources) {
      const text = readFileSync(file, "utf8");
      // Only `t("…")` calls: a `t(` inside `select(` or `set(` is not a key read.
      for (const match of text.matchAll(/\bt\(\s*"([^"]+)"/g)) {
        asked.set(match[1], file);
      }
    }

    // The scan is worthless if the pattern stopped matching the source.
    expect(asked.size).toBeGreaterThan(30);
    expect(asked.has("settings.owner.users.title")).toBe(true);
    // The row labels now live in a rule module, so the scan has to reach the
    // `.ts` files too or a missing label key would go unnoticed.
    expect(asked.has("settings.owner.models.kindVision")).toBe(true);
    expect(asked.has("settings.owner.users.roleOwner")).toBe(true);

    const missing = [...asked.entries()].filter(([key]) => resolve(en, key) === undefined);
    expect(missing).toEqual([]);
  });
});
