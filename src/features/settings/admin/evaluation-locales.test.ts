/**
 * evaluation-locales.test.ts — the evaluation dashboard's copy in every locale.
 *
 * The same guard the owner page has (see ../owner/locales.test.ts), for the
 * two namespaces the dashboard reads: `evaluation.*` (the feedback viewer and
 * the dev display gallery) and `settings.evaluation.*` (the summary panel).
 * A missing key renders as its own dot-path, a missing translation falls back
 * to English silently, and a key nobody reads ships dead copy — the three
 * failures this scan exists to catch.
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

const BUNDLES: Record<string, unknown> = { de, en, es, fr, it: it_, ja, nl, pt, sv, zh };

const SRC = join(import.meta.dir, "../../..");

/** Dot-path lookup, the way the provider resolves a key. */
function resolve(messages: unknown, key: string): string | undefined {
  const node = subtree(messages, key);
  return typeof node === "string" ? node : undefined;
}

/** Dot-path lookup of a whole subtree. */
function subtree(messages: unknown, key: string): unknown {
  let node: unknown = messages;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return node;
}

/** Every string leaf under a subtree, as dotted paths relative to it. */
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

/** Every `"evaluation.…"` / `"settings.evaluation.…"` literal in the app source. */
function usedKeys(): Set<string> {
  const used = new Set<string>();
  const files = readdirSync(SRC, { recursive: true })
    .map(String)
    .filter(
      (name) =>
        /\.(ts|tsx)$/.test(name) && !name.endsWith(".test.ts") && !name.endsWith(".test.tsx"),
    );
  for (const file of files) {
    const text = stripComments(readFileSync(join(SRC, file), "utf8"));
    for (const match of text.matchAll(/"(?:settings\.)?evaluation\.[\w.]+"/g)) {
      used.add(match[0].slice(1, -1));
    }
  }
  return used;
}

describe("the keys the evaluation dashboard asks for", () => {
  const used = usedKeys();

  it("are found by the scan", () => {
    expect(used.has("evaluation.feedback")).toBe(true);
    expect(used.has("evaluation.pageOf")).toBe(true);
    expect(used.has("settings.evaluation.title")).toBe(true);
  });

  it("resolve in every locale, non-empty", () => {
    const broken: string[] = [];
    for (const [locale, bundle] of Object.entries(BUNDLES)) {
      for (const key of used) {
        const value = resolve(bundle, key);
        if (value === undefined) broken.push(`${locale} missing ${key}`);
        else if (value === "") broken.push(`${locale} empty ${key}`);
      }
    }
    expect(broken).toEqual([]);
  });
});

describe("the evaluation namespaces", () => {
  const used = usedKeys();

  for (const namespace of ["evaluation", "settings.evaluation"]) {
    it(`${namespace} has the same keys in every locale, and none the app does not read`, () => {
      const english = new Set(leaves(subtree(en, namespace)));
      const problems: string[] = [];
      for (const [locale, bundle] of Object.entries(BUNDLES)) {
        const local = new Set(leaves(subtree(bundle, namespace)));
        for (const key of english) {
          if (!local.has(key)) problems.push(`${locale} missing ${namespace}.${key}`);
        }
        for (const key of local) {
          if (!english.has(key)) problems.push(`${locale} extra ${namespace}.${key}`);
        }
      }
      for (const key of english) {
        if (!used.has(`${namespace}.${key}`)) problems.push(`dead key ${namespace}.${key}`);
      }
      expect(problems).toEqual([]);
    });
  }
});
