/**
 * rail-locales.test.ts — the rail's copy in every locale.
 *
 * The rail names each panel by a locale key and states each panel's status in
 * words. Two failures are invisible at runtime: a key no bundle carries renders
 * as its own dot-path where a person expected a word, and a key missing from one
 * bundle falls back to English silently, so an Italian owner is handed an
 * English rail.
 *
 * The scan reads the section metadata rather than a list maintained by hand, so
 * adding a panel to the stack without telling the bundles fails here rather than
 * on screen.
 */

import { describe, expect, it } from "bun:test";
import de from "@locales/de.json";
import en from "@locales/en.json";
import es from "@locales/es.json";
import fr from "@locales/fr.json";
import it_ from "@locales/it.json";
import ja from "@locales/ja.json";
import nl from "@locales/nl.json";
import pt from "@locales/pt.json";
import sv from "@locales/sv.json";
import zh from "@locales/zh.json";
import { CONFIG_SECTION_IDS, CONFIG_SECTION_META } from "./sections-meta";

const BUNDLES: Record<string, unknown> = { de, en, es, fr, it: it_, ja, nl, pt, sv, zh };

/** The rail's own sentences. The status is spoken, so it has to be translated. */
const RAIL_KEYS = [
  "settings.rail.label",
  "settings.rail.eyebrow",
  "settings.rail.complete",
  "settings.rail.issue",
  "settings.rail.issues",
  "settings.rail.separate",
  "settings.rail.separateHint",
];

const LABEL_KEYS = [
  ...CONFIG_SECTION_IDS.map((id) => CONFIG_SECTION_META[id].labelKey),
  ...RAIL_KEYS,
];

function resolve(messages: unknown, key: string): string | undefined {
  let node: unknown = messages;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
}

describe("the copy the configuration rail asks for", () => {
  it("is found by the scan", () => {
    // A scan that matched nothing would make the assertions below vacuous.
    expect(LABEL_KEYS.length).toBe(CONFIG_SECTION_IDS.length + RAIL_KEYS.length);
    expect(LABEL_KEYS).toContain("settings.agent.title");
    expect(LABEL_KEYS).toContain("settings.models.title");
  });

  it("resolves in every locale, non-empty", () => {
    const broken: string[] = [];
    for (const [locale, bundle] of Object.entries(BUNDLES)) {
      for (const key of LABEL_KEYS) {
        const value = resolve(bundle, key);
        if (value === undefined) broken.push(`${locale} missing ${key}`);
        else if (value === "") broken.push(`${locale} empty ${key}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it("keeps the counted placeholder in both status sentences", () => {
    // A translation that drops {count} renders a sentence with no number in it,
    // which is the one thing the count is there for.
    const broken: string[] = [];
    for (const [locale, bundle] of Object.entries(BUNDLES)) {
      for (const key of ["settings.rail.issue", "settings.rail.issues"]) {
        if (!resolve(bundle, key)?.includes("{count}")) broken.push(`${locale}: ${key}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it("translates the rail's sentences rather than copying the English", () => {
    // Presence is not translation. Only the rail's own prose is checked this
    // way: a panel's name may legitimately be the same everywhere, as "Agent"
    // and "API Keys" are.
    const copied: string[] = [];
    for (const [locale, bundle] of Object.entries(BUNDLES)) {
      if (locale === "en") continue;
      for (const key of RAIL_KEYS) {
        const english = resolve(en, key);
        if (english?.includes(" ") && resolve(bundle, key) === english) {
          copied.push(`${locale}: ${key}`);
        }
      }
    }
    expect(copied).toEqual([]);
  });
});
