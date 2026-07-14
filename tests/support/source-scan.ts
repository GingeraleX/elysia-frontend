/**
 * source-scan.ts — reading the repository's own sources from a test.
 *
 * Some properties of this codebase are not properties of a component: "no
 * module is dead", "no surface draws a colour of its own", "no element is
 * defined twice". Rendering cannot assert them, so the guards that do read the
 * sources instead.
 *
 * The readers live here rather than in each guard because the guards have to
 * agree. Two scanners that disagree about what an import is will convict
 * different files, and the first one to be written becomes the truth by
 * accident.
 *
 * Two rules of the house apply to everything here:
 *
 *  - Comments are stripped before a source is matched. A guard that scans raw
 *    text convicts the very comment that documents the fix, and the natural
 *    reaction to that is to delete the explanation. The explanation is the
 *    part worth keeping.
 *
 *  - Nothing reads a regex group by numeric index. The package compiles with
 *    `noUncheckedIndexedAccess`, so every group is optional and every read has
 *    to be guarded.
 */

import { Glob } from "bun";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** The frontend package root — the directory that holds `package.json`. */
export const packageRoot = resolve(import.meta.dir, "../..");

/**
 * The Tailwind palettes.
 *
 * A theme token — `accent`, `warning`, `primary` — is not one of these: it is
 * a name the tenant can re-theme. A palette step is a fixed colour, and a
 * surface that draws one does not follow the tenant's theme.
 */
export const PALETTE_NAMES = [
  "amber",
  "red",
  "emerald",
  "green",
  "yellow",
  "orange",
  "blue",
  "purple",
  "pink",
  "indigo",
  "violet",
  "teal",
  "cyan",
  "sky",
  "rose",
  "lime",
  "fuchsia",
  "slate",
  "gray",
  "grey",
  "zinc",
  "neutral",
  "stone",
] as const;

/**
 * The colours that Tailwind names without a step.
 *
 * `white` and `black` are absolute, which is the same objection: they cannot
 * follow a theme.
 */
export const ABSOLUTE_COLOURS = ["white", "black"] as const;

/**
 * The emoji blocks.
 *
 * An icon belongs to the interface, drawn by the interface. An emoji inside a
 * string is a picture the application does not control: it cannot inherit the
 * theme, it cannot be sized by the layout, and it renders differently on every
 * platform.
 */
export const EMOJI_PATTERN =
  /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE0F}\u{1F1E6}-\u{1F1FF}]/u;

/** Whether a file is a test. */
export function isTestFile(file: string): boolean {
  return /\.test\.[jt]sx?$/.test(file);
}

let sourceFileCache: string[] | null = null;

/**
 * Every source file of the application, relative to the package root.
 *
 * The paths are relative to the root so that a guard can print them the way a
 * developer sees them in an editor.
 *
 * The list is cached: the guards ask for it once per rule and the walk is not
 * free.
 */
export function allSourceFiles(): string[] {
  if (sourceFileCache) return sourceFileCache;
  const files: string[] = [];
  for (const dir of ["app", "src"]) {
    for (const relative of new Glob("**/*.{ts,tsx}").scanSync(dir)) {
      files.push(`${dir}/${relative}`);
    }
  }
  sourceFileCache = files;
  return files;
}

/** The source files that are not tests. */
export function applicationSourceFiles(): string[] {
  return allSourceFiles().filter((file) => !isTestFile(file));
}

/** The text of a source file. */
export function readSource(file: string): string {
  return readFileSync(join(packageRoot, file), "utf8");
}

/** Whether a character is part of a word — a letter, a digit or an underscore. */
function isWordChar(char: string): boolean {
  return /[\w]/.test(char);
}

/**
 * The source with its comments removed.
 *
 * The scanner walks the text rather than matching it with one regular
 * expression, because a regular expression cannot tell a string from a
 * comment without also mistaking an apostrophe in prose — "don't" — for the
 * start of a string. A scanner that makes that mistake swallows the text
 * between the two apostrophes, and a guard that reads the swallowed text
 * convicts nothing.
 */
export function withoutComments(text: string): string {
  let out = "";
  let index = 0;
  let quote: string | null = null;
  // The last character that is not whitespace. It is tracked rather than read
  // back out of `out`, because reading it back is quadratic and the scan runs
  // over every file of the application.
  let lastNonSpace = "";

  while (index < text.length) {
    const char = text[index] ?? "";
    const next = text[index + 1] ?? "";

    if (quote) {
      if (char === "\\") {
        out += text.slice(index, index + 2);
        index += 2;
        continue;
      }
      if (char === quote) quote = null;
      out += char;
      if (!/\s/.test(char)) lastNonSpace = char;
      index++;
      continue;
    }

    const opensString =
      char === '"' ||
      char === "`" ||
      (char === "'" && lastNonSpace !== "" && !isWordChar(lastNonSpace));
    if (opensString) {
      quote = char;
      out += char;
      lastNonSpace = char;
      index++;
      continue;
    }

    if (char === "/" && next === "/") {
      while (index < text.length && text[index] !== "\n") index++;
      continue;
    }
    if (char === "/" && next === "*") {
      index += 2;
      while (index < text.length && !(text[index] === "*" && text[index + 1] === "/")) index++;
      index += 2;
      continue;
    }

    out += char;
    if (!/\s/.test(char)) lastNonSpace = char;
    index++;
  }
  return out;
}

/**
 * The source with its JSX expressions removed.
 *
 * What is left between two tags is text a reader sees. The braces are
 * balanced rather than matched with a regular expression, because an
 * expression that holds another expression — a map over a list of rows — is
 * exactly the case a flat pattern gets wrong.
 */
export function withoutExpressions(text: string): string {
  let out = "";
  let index = 0;
  let depth = 0;
  let quote: string | null = null;
  let lastNonSpace = "";

  while (index < text.length) {
    const char = text[index] ?? "";

    if (quote) {
      if (char === "\\") {
        index += 2;
        continue;
      }
      if (char === quote) quote = null;
      index++;
      continue;
    }

    const opensString =
      char === '"' ||
      char === "`" ||
      (char === "'" && lastNonSpace !== "" && !isWordChar(lastNonSpace));
    if (opensString) {
      quote = char;
      index++;
      continue;
    }

    if (char === "{") {
      depth++;
      index++;
      continue;
    }
    if (char === "}") {
      if (depth > 0) depth--;
      index++;
      continue;
    }

    if (depth === 0) {
      out += char;
      if (!/\s/.test(char)) lastNonSpace = char;
    }
    index++;
  }
  return out;
}

/**
 * The attribute values a file sets.
 *
 * The prose of an attribute — a title, a placeholder, a label — is prose a
 * reader sees, and it is as untranslatable as a sentence in the markup.
 */
export function attributeProseOf(code: string): string[] {
  const found: string[] = [];
  const pattern = /\b(?:title|placeholder|aria-label|alt)\s*=\s*"([^"]*)"/g;
  for (const match of code.matchAll(pattern)) {
    const value = (match[1] ?? "").replace(/\s+/g, " ").trim();
    if (value.length > 0) found.push(value);
  }
  return found;
}

/**
 * The text nodes a source renders.
 *
 * Between two tags is where a reader's text lives. The scan is over the raw
 * source rather than over the expression-stripped source, so a text node inside
 * a JSX expression — `{rows.map((row) => <li>Some sentence</li>)}` — is read as
 * well as one in plain markup. Stripping the expressions first would remove the
 * markup inside them along with the expression, and a sentence hidden in a map
 * would never be seen.
 */
export function textNodesOf(code: string): string[] {
  const found: string[] = [];
  for (const match of code.matchAll(/>([^<>]+)</g)) {
    const text = (match[1] ?? "").replace(/\s+/g, " ").trim();
    if (text.length > 0) found.push(text);
  }
  return found;
}

/**
 * Whether a run of text reads as a sentence rather than as code.
 *
 * A sentence is words and prose punctuation: a comma, a full stop, an
 * apostrophe. A fragment of JavaScript is punctuation of another kind — the
 * `? "a" : "b"` of a conditional, the `<T,>` of a generic, the `=>` of an arrow.
 * A rule that convicts those convicts the language rather than the copy, and a
 * rule that is turned off by the noise is a rule nobody trusts.
 */
export function readsAsProse(text: string): boolean {
  if (/[{}()=;?:!|&<>$`"]/.test(text)) return false;
  const words = text.split(" ").filter(Boolean);
  const lowerCase = words.filter((word) => /^[a-zà-ÿ]/.test(word));
  return words.length >= 4 && lowerCase.length >= 2;
}

/**
 * The module specifiers a file imports.
 *
 * The dynamic form counts: a page that the application loads with
 * `next/dynamic` is very much imported, and a scanner that only sees the
 * static form decides the opposite.
 */
export function importSpecifiers(text: string): string[] {
  const specifiers: string[] = [];
  const pattern = /(?:from|import)\s*\(?\s*["']([^"']+)["']/g;
  for (const match of text.matchAll(pattern)) {
    const specifier = match[1];
    if (specifier) specifiers.push(specifier);
  }
  return specifiers;
}

/**
 * The file a specifier points at, or null when it points outside the
 * repository's own sources.
 *
 * The three specifier forms the application uses are resolved: the `@/`
 * alias for `src`, the `~/` alias for `app`, and the relative form.
 */
export function resolveSpecifier(specifier: string, fromFile: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) {
    base = join("src", specifier.slice(2));
  } else if (specifier.startsWith("~/")) {
    base = join("app", specifier.slice(2));
  } else if (specifier.startsWith("./") || specifier.startsWith("../")) {
    base = join(dirname(fromFile), specifier);
  } else {
    return null;
  }
  const candidates = [
    base,
    `${base}.tsx`,
    `${base}.ts`,
    join(base, "index.tsx"),
    join(base, "index.ts"),
  ];
  for (const candidate of candidates) {
    if (existsSync(join(packageRoot, candidate))) return candidate;
  }
  return null;
}

let graphCache: Map<string, string[]> | null = null;

/** The import graph: every application file, and what it imports. */
function importGraph(): Map<string, string[]> {
  if (graphCache) return graphCache;
  const graph = new Map<string, string[]>();
  for (const file of applicationSourceFiles()) {
    const modules: string[] = [];
    for (const specifier of importSpecifiers(readSource(file))) {
      const resolved = resolveSpecifier(specifier, file);
      if (resolved) modules.push(resolved);
    }
    graph.set(file, modules);
  }
  graphCache = graph;
  return graph;
}

/** The repository modules a file imports. */
export function importedModules(file: string): string[] {
  return importGraph().get(file) ?? [];
}

/**
 * The application files that import a module.
 *
 * Tests are not counted: a module that only its own test imports is dead
 * weight, not a live part of the application.
 */
export function importersOf(module: string): string[] {
  const graph = importGraph();
  const importers: string[] = [];
  for (const [file, modules] of graph) {
    if (modules.includes(module)) importers.push(file);
  }
  return importers;
}

/**
 * The modules of a folder that nothing reaches.
 *
 * A folder is a unit. The modules of it that the rest of the application
 * imports are its roots; everything those roots reach — directly, or through
 * another module of the folder — is alive. What is left is a subtree nothing
 * can reach, and a subtree nothing can reach is dead code however carefully it
 * is written.
 *
 * The rule is deliberately stronger than "is anything importing this file". A
 * file that only a dead file imports is itself dead, and a scanner that stops
 * at the first importer reports the tip of the subtree and leaves the rest
 * behind.
 */
export function unreachableModules(folder: string): string[] {
  const inside = applicationSourceFiles().filter((file) => file.startsWith(`${folder}/`));
  const roots = inside.filter((file) =>
    applicationSourceFiles().some(
      (other) => !other.startsWith(`${folder}/`) && importedModules(other).includes(file),
    ),
  );

  const reached = new Set<string>();
  const stack = [...roots];
  while (stack.length > 0) {
    const file = stack.pop();
    if (!file || reached.has(file)) continue;
    reached.add(file);
    for (const dependency of importedModules(file)) {
      if (dependency.startsWith(`${folder}/`)) stack.push(dependency);
    }
  }
  return inside.filter((file) => !reached.has(file));
}

/**
 * The palette steps a source draws.
 *
 * The name is matched inside a class list, so the hyphen that joins it to its
 * utility — `text-amber-400` — is part of the match rather than a boundary
 * that hides it.
 */
export function paletteOffences(code: string): string[] {
  const found: string[] = [];
  const numeric = new RegExp(`(?<![\\w])(${PALETTE_NAMES.join("|")})-\\d{2,3}(?![\\w-])`, "g");
  for (const match of code.matchAll(numeric)) {
    const token = match[0];
    if (token) found.push(token);
  }
  const absolute = new RegExp(`(?<![\\w])(${ABSOLUTE_COLOURS.join("|")})(?![\\w-])`, "g");
  for (const match of code.matchAll(absolute)) {
    const token = match[0];
    if (token) found.push(token);
  }
  return found;
}

/** The line a match sits on, counted from one. */
export function lineOf(code: string, index: number): number {
  return code.slice(0, index).split("\n").length;
}
