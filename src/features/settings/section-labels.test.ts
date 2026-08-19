/**
 * section-labels.test.ts — the Settings sub-menu's copy in every locale.
 *
 * The registry names each subpage by a locale key, and the sidebar renders
 * whatever that key resolves to. Two failures are invisible at runtime: a key no
 * bundle carries renders as its own dot-path ("settings.sections.appearance")
 * where a person expected a word, and a key missing from one bundle falls back
 * to English silently, so an Italian reader is handed an English row.
 *
 * The scan reads the registry rather than a list maintained by hand, so renaming
 * a subpage's key without telling the bundles fails here rather than on screen.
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
import { SETTINGS_SECTIONS, TIER_LABEL_KEY } from "./sections";

const BUNDLES: Record<string, unknown> = { de, en, es, fr, it: it_, ja, nl, pt, sv, zh };

/** Every label the sub-menu draws: each subpage's name and each tier's heading. */
const LABEL_KEYS = [
  ...SETTINGS_SECTIONS.map((section) => section.labelKey),
  ...Object.values(TIER_LABEL_KEY),
];

/** Dot-path lookup, the way the provider resolves a key. */
function resolve(messages: unknown, key: string): string | undefined {
  let node: unknown = messages;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
}

describe("the labels the Settings sub-menu asks for", () => {
  it("are found by the scan", () => {
    // A scan that matched nothing would make the assertions below vacuous.
    expect(LABEL_KEYS.length).toBe(SETTINGS_SECTIONS.length + 3);
    expect(LABEL_KEYS).toContain("settings.sections.appearance");
    expect(LABEL_KEYS).toContain("settings.adminSettings");
  });

  it("resolve in every locale, non-empty", () => {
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

  it("translates the tier headings rather than copying the English", () => {
    // Presence is not translation: a heading wired up with its English value
    // passes every other assertion here while shipping an untranslated menu.
    // Only the headings are checked this way — a subpage name may legitimately
    // be the same everywhere, as "ERP / CRM" is.
    const copied: string[] = [];
    for (const [locale, bundle] of Object.entries(BUNDLES)) {
      if (locale === "en") continue;
      for (const key of Object.values(TIER_LABEL_KEY)) {
        const english = resolve(en, key);
        if (english?.includes(" ") && resolve(bundle, key) === english) {
          copied.push(`${locale}: ${key}`);
        }
      }
    }
    expect(copied).toEqual([]);
  });
});
