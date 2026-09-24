/**
 * locales.test.ts — the owner page's copy in every locale.
 *
 * Three failures are invisible at runtime, which is why they are tested here:
 *
 * - A missing key does not throw. `t` returns the key path, so the page renders
 *   "settings.owner.system.title" and looks like a component bug.
 * - A missing key in a *non-English* locale falls back to English silently, so a
 *   half-translated page reads as an untranslated one.
 * - The reverse, a key nobody reads, ships dead copy: this checkpoint exists
 *   because six of them (`maxTenants`, `maxGlobalUsers`, `globalRateLimit`,
 *   `userRateLimit`, `enableMonitoring`, `loggingLevel`) had been sitting
 *   unused while the page hard-coded the same words in English.
 *
 * The scan reads source rather than a list someone maintains by hand: a renamed
 * key in a component is caught, and so is a key added to a locale but never
 * asked for.
 */

import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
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
import { ADVERTISED_LOCALES, LOCALES } from "@/lib/i18n/locales";
import { MESSAGE_MAP, SUPPORTED_LANGUAGES } from "@/contexts/localization-context";
import { entry } from "@/lib/narrow";

const BUNDLES: Record<string, unknown> = { de, en, es, fr, it: it_, ja, nl, pt, sv, zh };

/** Dot-path lookup, the way the provider resolves a key. */
function resolve(messages: unknown, key: string): string | undefined {
  let node: unknown = messages;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
}

/** Every string leaf under a subtree, as dotted paths. */
function leaves(node: unknown, prefix = ""): string[] {
  if (typeof node !== "object" || node === null) return [prefix.slice(0, -1)];
  return Object.entries(node as Record<string, unknown>).flatMap(([key, value]) =>
    leaves(value, `${prefix}${key}.`),
  );
}

/** Comments mention keys; only literals in code count as a use. */
function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");
}

/** The owner section modules and their rule helpers, minus the tests. */
function sources(): string[] {
  const dir = join(import.meta.dir);
  const isSource = (name: string) =>
    /\.(ts|tsx)$/.test(name) && !name.endsWith(".test.ts") && !name.endsWith(".test.tsx");
  return [
    ...readdirSync(dir)
      .filter(isSource)
      .map((name) => join(dir, name)),
    // Deployment is a panel of the Configuration stack, so its name is declared
    // alongside the other panels' and read through t(meta.labelKey). A scan that
    // stopped at this directory would call that key dead while it is on screen.
    join(dir, "../../configuration/sections-meta.tsx"),
  ];
}

/** Every `"settings.…"` literal in the page's source. */
function usedKeys(): Map<string, string> {
  const used = new Map<string, string>();
  for (const file of sources()) {
    for (const match of stripComments(readFileSync(file, "utf8")).matchAll(/"settings\.[\w.]+"/g)) {
      used.set(match[0].slice(1, -1), file);
    }
  }
  return used;
}

describe("the keys the owner page asks for", () => {
  const used = usedKeys();

  it("are found by the scan", () => {
    // A scan that silently matches nothing would make every assertion below
    // vacuous, so it asserts its own coverage first.
    expect(used.size).toBeGreaterThan(40);
    expect(used.has("settings.owner.users.title")).toBe(true);
    expect(used.has("settings.owner.models.title")).toBe(true);
  });

  it("resolve in every locale", () => {
    // The provider falls back to English, so a missing translation in `de` looks
    // like an untranslated page rather than a bug. This is the only place that
    // notices.
    const missing: string[] = [];
    for (const [locale, bundle] of Object.entries(BUNDLES)) {
      for (const key of used.keys()) {
        if (resolve(bundle, key) === undefined) missing.push(`${locale}: ${key}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("are all non-empty, so a placeholder cannot ship as a label", () => {
    const empty: string[] = [];
    for (const [locale, bundle] of Object.entries(BUNDLES)) {
      for (const key of used.keys()) {
        if (resolve(bundle, key) === "") empty.push(`${locale}: ${key}`);
      }
    }
    expect(empty).toEqual([]);
  });
});

describe("the settings.owner subtree", () => {
  const english = new Set(
    leaves(entry(en as Record<string, { owner?: unknown }>, "settings").owner),
  );

  it("has the same keys in every locale as it does in English", () => {
    // Both directions: a locale missing a key falls back to English, and a locale
    // carrying a key English dropped is dead copy no one will notice.
    const drift: string[] = [];
    for (const [locale, bundle] of Object.entries(BUNDLES)) {
      const local = new Set(
        leaves(entry(bundle as Record<string, { owner?: unknown }>, "settings").owner),
      );
      for (const key of english) if (!local.has(key)) drift.push(`${locale} missing ${key}`);
      for (const key of local) if (!english.has(key)) drift.push(`${locale} extra   ${key}`);
    }
    expect(drift).toEqual([]);
  });

  it("has no key the page does not read", () => {
    // This is what "wire up or remove the dead keys" means as a test: the six
    // keys that were dead before this pass had been dead for a while, and
    // nothing said so.
    const used = usedKeys();
    const dead = [...english].filter((key) => !used.has(`settings.owner.${key}`));
    expect(dead).toEqual([]);
  });

  it("translates the prose, rather than copying the English sentence in", () => {
    // Presence is not translation. A key wired up with its English value passes
    // every other assertion here while shipping an untranslated page — that is
    // exactly what happened once during this pass, and the mechanical insertion
    // looked successful. Long strings are prose, and prose is never identical
    // across languages; short labels legitimately are ("Version", "Beta").
    const prose = [...english].filter(
      (key) => (resolve(en, `settings.owner.${key}`) ?? "x").length > 30,
    );
    const copied: string[] = [];
    for (const [locale, bundle] of Object.entries(BUNDLES)) {
      if (locale === "en") continue;
      for (const key of prose) {
        const path = `settings.owner.${key}`;
        if (resolve(bundle, path) === resolve(en, path)) copied.push(`${locale}: ${path}`);
      }
    }
    expect(copied).toEqual([]);
  });
});

describe("the locale list", () => {
  it("only names locales that have a bundle on disk", () => {
    // A locale in the switcher with no bundle renders entirely in English under
    // its own `<html lang>`, which reads as a broken translation.
    const withoutBundle = LOCALES.filter((locale) => !(locale in BUNDLES));
    expect(withoutBundle).toEqual([]);
  });

  it("ships no bundle a visitor cannot select", () => {
    // The registry is hand-written, so a translated file can land on disk and
    // sit there unread: `ja`, `nl`, `sv` and `zh` did exactly that for months.
    // Reading the directory is the only version of this test that notices a new
    // file; a list of imports in the test would go stale the same way.
    const onDisk = readdirSync(join(import.meta.dir, "../../../../locales"))
      .filter((name) => name.endsWith(".json"))
      .map((name) => name.slice(0, -".json".length));
    expect(onDisk.length).toBeGreaterThan(5);
    const unreachable = onDisk.filter((locale) => !(LOCALES as readonly string[]).includes(locale));
    expect(unreachable).toEqual([]);
  });

  it("loads every locale it names, and names every locale it loads", () => {
    // The bundles above are files; this is the registry the provider actually
    // reads. `ja`, `nl`, `sv` and `zh` sat on disk unimported for exactly this
    // reason — nothing distinguished "written" from "shipped" — so the two
    // directions are asserted separately.
    const notLoaded = LOCALES.filter((locale) => !(locale in MESSAGE_MAP));
    expect(notLoaded).toEqual([]);

    const notListed = Object.keys(MESSAGE_MAP).filter(
      (locale) => !(LOCALES as readonly string[]).includes(locale),
    );
    expect(notListed).toEqual([]);
  });

  it("advertises only locales it can actually load", () => {
    // An hreflang tag or a sitemap row promises that the URL speaks the language.
    // Advertising a locale that has no entry in the message map is that promise
    // broken twice: the page renders English and the crawler indexes it anyway.
    const advertisedButMissing = ADVERTISED_LOCALES.filter((locale) => !(locale in MESSAGE_MAP));
    expect(advertisedButMissing).toEqual([]);

    const advertisedButNotServed = ADVERTISED_LOCALES.filter(
      (locale) => !(LOCALES as readonly string[]).includes(locale),
    );
    expect(advertisedButNotServed).toEqual([]);
  });

  it("offers exactly the loadable locales in the language switcher", () => {
    // The switcher is a hand-written array, so nothing stops it from drifting
    // away from the registry in either direction: an option that does nothing,
    // or a loadable language a visitor can never reach.
    const offered = SUPPORTED_LANGUAGES.map((entry) => entry.value).sort();
    expect(offered).toEqual([...LOCALES].sort());

    const unlabelled = SUPPORTED_LANGUAGES.filter(
      (entry) => !entry.label || !entry.nativeLabel,
    ).map((entry) => entry.value);
    expect(unlabelled).toEqual([]);
  });
});
