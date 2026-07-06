/**
 * uniformity.test.ts — the import page is part of the application, not a
 * separate product.
 *
 * The import page was written as if it were: it drew its own frames, its own
 * inputs, its own buttons, its own warning colours and its own English copy,
 * and none of them matched the rest of the application. A reader who learned
 * the dashboard had to learn the import page again.
 *
 * The rules here are the ones that keep it from drifting back:
 *
 *  - The colours are theme tokens. A palette step is a fixed colour; a tenant
 *    that re-themes the application re-themes the tokens and leaves the
 *    palette behind.
 *
 *  - The controls are the shared primitives. A form that types its own input
 *    does not get the shared focus ring, the shared disabled state or the
 *    shared placeholder colour.
 *
 *  - The frames are the shared panel. A page that draws its own border knows
 *    nothing about the border token, and a heavy `border-foreground` outline
 *    reads as a box rather than as part of the application.
 *
 *  - The words come from the locale bundles. The page was rendering English
 *    warnings inside an Italian interface, which is the loudest possible sign
 *    that a surface belongs to another application.
 *
 *  - Nothing in the feature is dead. The folder used to hold a second, older
 *    import wizard that nothing reached.
 */

import { describe, expect, it } from "bun:test";
import { Glob } from "bun";

import {
  applicationSourceFiles,
  attributeProseOf,
  paletteOffences,
  readsAsProse,
  readSource,
  textNodesOf,
  unreachableModules,
  withoutComments,
  withoutExpressions,
} from "../../../tests/support/source-scan";

/** The feature's own sources, tests excluded. */
function featureSources(): string[] {
  const files: string[] = [];
  for (const relative of new Glob("**/*.{ts,tsx}").scanSync("src/features/data-import")) {
    if (/\.test\.[jt]sx?$/.test(relative)) continue;
    files.push(`src/features/data-import/${relative}`);
  }
  return files;
}

/**
 * The prose a file renders.
 *
 * The JSX expressions are removed first: what is left between two tags is
 * text a reader sees. A run of four words or more, with more than one of
 * them a plain lower-case word, is a sentence — a list of file extensions is
 * not — and a sentence in the markup is a sentence the application cannot
 * translate.
 */
function proseOf(code: string): string[] {
  const withoutJsx = withoutExpressions(code);
  const sentences: string[] = [];
  for (const match of withoutJsx.matchAll(/>([^<>]+)</g)) {
    const text = (match[1] ?? "").replace(/\s+/g, " ").trim();
    const words = text.split(" ").filter(Boolean);
    const lowerCase = words.filter((word) => /^[a-zà-ÿ]/.test(word));
    if (words.length >= 4 && lowerCase.length >= 2) sentences.push(text);
  }
  return sentences;
}

/** The raw form controls a file draws. */
function rawControlsOf(code: string): string[] {
  const found: string[] = [];
  for (const match of code.matchAll(/<button\b[^>]*>/g)) {
    const tag = match[0];
    if (tag) found.push(tag.slice(0, 60));
  }
  for (const match of code.matchAll(/<input\b[^>]*>/g)) {
    const tag = match[0];
    // A file picker has no shared primitive, and the browser's own one is
    // the right control for it.
    if (tag && !tag.includes('type="file"')) found.push(tag.slice(0, 60));
  }
  return found;
}

describe("the import feature", () => {
  it("draws no colour from a Tailwind palette", () => {
    const offenders: string[] = [];
    for (const file of featureSources()) {
      const code = withoutComments(readSource(file));
      for (const token of paletteOffences(code)) {
        offenders.push(`${file} — ${token}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("draws no frame of its own", () => {
    // `border-foreground` is a near-white outline in the dark theme: it reads
    // as a box drawn around the content rather than as a surface of the
    // application. The frame is the shared panel's job.
    const offenders: string[] = [];
    for (const file of featureSources()) {
      const code = withoutComments(readSource(file));
      for (const token of ["border-foreground", "bg-foreground"]) {
        if (new RegExp(`(?<![\\w-])${token}(?![\\w-])`).test(code)) {
          offenders.push(`${file} — ${token}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("uses the shared form controls rather than its own", () => {
    const offenders: string[] = [];
    for (const file of featureSources()) {
      const code = withoutComments(readSource(file));
      for (const control of rawControlsOf(code)) {
        offenders.push(`${file} — ${control}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("renders no prose of its own", () => {
    const offenders: string[] = [];
    for (const file of featureSources()) {
      if (!file.endsWith(".tsx")) continue;
      const code = withoutComments(readSource(file));
      for (const sentence of proseOf(code)) {
        offenders.push(`${file} — "${sentence}"`);
      }
      for (const attribute of attributeProseOf(code)) {
        offenders.push(`${file} — attribute "${attribute}"`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("renders no prose of its own inside a mapped expression either", () => {
    // The check above reads the source with its expressions removed, so it sees
    // the markup between tags and nothing else. A sentence inside a map — the
    // `{rows.map((row) => <li>Some sentence</li>)}` of a list — is markup too,
    // and it is just as untranslatable: an Italian reader is told, in English,
    // what the row means. The text is read here from the raw source, so the
    // markup inside an expression is read with the rest of it.
    const offenders: string[] = [];
    for (const file of featureSources()) {
      if (!file.endsWith(".tsx")) continue;
      const code = withoutComments(readSource(file));
      for (const node of textNodesOf(code)) {
        if (readsAsProse(node)) offenders.push(`${file} — "${node}"`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("holds nothing that nothing reaches", () => {
    expect(unreachableModules("src/features/data-import")).toEqual([]);
  });
});

describe("the shared library", () => {
  it("is not shadowed by a copy of a primitive inside a feature", () => {
    // The primitives live in `src/components/ui`. A feature that keeps its
    // own `Button` has two buttons, and only one of them is the application's.
    const offenders: string[] = [];
    for (const file of applicationSourceFiles()) {
      if (!file.startsWith("src/features/")) continue;
      const code = withoutComments(readSource(file));
      for (const match of code.matchAll(
        /export\s+(?:const|function|class)\s+(Button|Input|Panel|Notice|EmptyState|TextField)\b/g,
      )) {
        offenders.push(`${file} — ${match[1]}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
