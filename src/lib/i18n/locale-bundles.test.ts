/**
 * locale-bundles.test.ts — the copy of the import page and of the reasoning view.
 *
 * Four properties are checked for the import page, and all of them are about the
 * copy rather than about the code that reads it.
 *
 * The first is that the page's copy carries no emoji. An emoji inside a string
 * is a picture the application does not control: it cannot inherit the theme, it
 * cannot be sized by the layout around it, and it renders differently on every
 * platform. The import page was the loudest offender — a row of warning signs
 * and a row of tick marks inside the text of the warnings — and an icon
 * belongs to the interface, drawn by the interface; the interface has one.
 *
 * The second is that the copy is complete in every language. The page warns a
 * reader about a file set that cannot be ingested, and the warning used to be an
 * English sentence written into the markup — an Italian reader was told, in
 * English, that the run would fail. The copy now lives in the bundles, and a
 * bundle that is missing a key falls back to English silently, which is the
 * failure this check makes loud.
 *
 * The third is that no language says more than another: a key English does not
 * have is copy nobody reads, and it is a sign that two bundles have drifted.
 *
 * The fourth is that no copy is left behind: a key in the bundle that no
 * source file asks for is a sentence the application can never show, and it is
 * the locale-bundle version of the dead module.
 *
 * The reasoning view is checked the same way, over the labels it shows: they
 * are read by a person who wants to know what a turn did, and a label that is
 * missing from a bundle falls back to English silently. So is the panel's
 * prompt anatomy, whose bars name the parts of the prompt the owner of the
 * deployment is looking at, and so is the quota dialog, whose copy answers a
 * turn that was refused: the reader is told which quota ran out and offered
 * the way past it, and a dialog that answers in English is a dialog that
 * answers half the readers.
 */

import { describe, expect, it } from "bun:test";

import {
  applicationSourceFiles,
  EMOJI_PATTERN,
  readSource,
  withoutComments,
} from "../../../tests/support/source-scan";
import { TOOL_NAMES } from "@enviria/contracts";
import { TOOL_LABELS, TOOL_PLAIN_LABELS, explainTool } from "../tool-explainer";
import { LOCALES } from "./locales";

/** A locale bundle, as the application loads it. */
type Bundle = Record<string, unknown>;

/** The bundles, loaded from disk. */
async function bundles(): Promise<Record<string, Bundle>> {
  const loaded: Record<string, Bundle> = {};
  for (const locale of LOCALES) {
    loaded[locale] = (await Bun.file(`locales/${locale}.json`).json()) as Bundle;
  }
  return loaded;
}

/** The value at a dotted path, or undefined. */
function at(bundle: Bundle, path: string): unknown {
  let current: unknown = bundle;
  for (const segment of path.split(".")) {
    if (!current || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

/** Every dotted path of a bundle that carries a string. */
function stringPaths(value: unknown, prefix = ""): string[] {
  if (typeof value === "string") return [prefix];
  if (!value || typeof value !== "object") return [];
  const paths: string[] = [];
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    paths.push(...stringPaths(child, prefix ? `${prefix}.${key}` : key));
  }
  return paths;
}

/**
 * The paths of a family of copy, in a bundle.
 *
 * A family is a place in the bundle where one surface's labels live: the
 * chat's flat labels, the quota dialog's nested ones. Each family knows how
 * to list its own paths, because the chat's labels sit directly under "chat"
 * while the dialog's sit under "dialog.quota".
 */
type Family = (bundle: Bundle) => string[];

/**
 * The chat labels whose key begins with a prefix.
 *
 * Two families of them: the reasoning view's labels, which begin with "trace",
 * and the prompt anatomy's, which begin with "reasoningSection". Both are read
 * by a person — one who wants to know what a turn did, the other who owns the
 * deployment — and every one of these is a label that person sees.
 */
function chatPaths(bundle: Bundle, prefix: string): string[] {
  const chat = at(bundle, "chat");
  if (!chat || typeof chat !== "object") return [];
  return Object.entries(chat as Record<string, unknown>)
    .filter(([key, value]) => key.startsWith(prefix) && typeof value === "string")
    .map(([key]) => `chat.${key}`);
}

/**
 * Every path of a nested family of copy.
 *
 * The dialogs keep their copy under a family of their own, so the paths are
 * the family's own paths with the family in front of them.
 */
function familyPaths(bundle: Bundle, family: string): string[] {
  return stringPaths(at(bundle, family)).map((path) => `${family}.${path}`);
}

/** The reasoning view's labels. */
const traceFamily: Family = (bundle) => chatPaths(bundle, "trace");

/** The prompt anatomy's labels, on the reasoning panel's timing page. */
const anatomyFamily: Family = (bundle) => chatPaths(bundle, "reasoningSection");

/**
 * The names of the tools, in both readings of them.
 *
 * A tool is the first thing the reasoning view tells a reader about a turn, and
 * it used to be told in machine language: `query`. The short label names the
 * tool in the turn rail, the plain sentence says what it did in the overview,
 * and a reader who is missing either is back to reading an identifier.
 */
const toolFamily: Family = (bundle) => chatPaths(bundle, "tool");

/** The quota dialog's copy. */
const quotaFamily: Family = (bundle) => familyPaths(bundle, "dialog.quota");

/**
 * The agent section's copy, in both scopes it is shown in.
 *
 * The capability toggles are read by a tenant deciding what a turn may do, and
 * by a reader scoping one conversation. A toggle whose label is missing from a
 * bundle falls back to English silently, and a toggle whose description is
 * missing leaves the reader to guess what they just switched on.
 */
const agentFamily: Family = (bundle) => familyPaths(bundle, "settings.agent");

/**
 * The ERP approval card's copy.
 *
 * The card is where a person decides whether a staged business write runs, so
 * its labels are read at the moment of that decision. A label that falls back
 * to English asks an Italian reader to approve a change in a language they may
 * not read, and the executed sentence carries the record ids inside it.
 */
const erpApprovalFamily: Family = (bundle) => chatPaths(bundle, "erpApproval");

/**
 * The record inspector's copy.
 *
 * The inspector opens both in the full-page explorer and inside a chat card,
 * and a reader who opens a record in an Italian session must not be told its
 * fields and controls in English.
 */
const dataCellFamily: Family = (bundle) => familyPaths(bundle, "dataCell");

/**
 * The sentences a failed write is answered with.
 *
 * The backend stores the adapter's language-neutral code, and the card asks
 * for the sentence by name at render time — so a code missing from a bundle
 * puts the dotted key itself on the screen, in every language at once.
 */
const erpErrorsFamily: Family = (bundle) => familyPaths(bundle, "chat.erpErrors");

/**
 * Every code the adapter can fail with.
 *
 * Pinned here because the vocabulary lives in the backend's domain
 * (SafeErpError), which the frontend cannot import: this list is the promise
 * that the copy covers every failure the card can be asked to name.
 */
const ERP_ERROR_CODES = [
  "invalid_query",
  "invalid_response",
  "invalid_connection",
  "endpoint_denied",
  "request_failed",
  "request_timed_out",
  "redirect_refused",
  "access_denied",
  "response_too_large",
  "company_scope_denied",
  "writes_not_enabled",
  "cancelled",
] as const;

/**
 * The sentence a request that outran its budget is answered with.
 *
 * It is produced by the transport, which has no component to read a bundle
 * from, so it asks for the sentence by name. A bundle missing it falls back to
 * a hardcoded English string in the client — the one place a translation gap
 * would not even show as a key path.
 */
const deadlineFamily: Family = () => ["errors.requestTimedOut"];

/**
 * The preset editor's copy.
 *
 * The editor is the surface a tenant reads to find out what their graph says,
 * and the canvas added three more labels to it. A label that is missing from a
 * bundle falls back to English silently, so the editor would show an English
 * button in an Italian session — the same failure the other families are
 * checked for.
 */
const presetsFamily: Family = (bundle) => familyPaths(bundle, "presets");

/**
 * The copy of the two depth rows.
 *
 * The elevation row and the relief row are the theme editor's only depth
 * controls — one for the drop shadow, one for the neumorphic relief — and the
 * labels beside them were English in every session because the keys were
 * missing from the bundles. A fallback is silent, so this check is what makes
 * the gap loud.
 */
const ELEVATION_PATHS = [
  "settings.theme.comp.cardElevation",
  "settings.theme.comp.cardElevationDesc",
  "settings.theme.comp.cardRelief",
  "settings.theme.comp.cardReliefDesc",
] as const;

const elevationFamily: Family = (bundle) =>
  ELEVATION_PATHS.filter((path) => at(bundle, path) !== undefined);

/**
 * The labels of the Components panel's selects.
 *
 * The card style and the button shape are offered as a list of names, and a
 * name missing from a bundle falls back to English silently: an Italian
 * reader was shown "Elevated" and "Outlined" in the middle of a translated
 * panel, and the neumorphic style joined them there.
 */
const compOptionsFamily: Family = (bundle) => familyPaths(bundle, "settings.theme.comp.opt");

/**
 * The layout panel's copy.
 *
 * The panel is where a tenant arranges the shell, and its rows were English
 * in every session: the keys for the layout preset, the sidebar width and the
 * row spacing were missing from the bundles, and three of the ten languages
 * had no layout copy at all. A missing key falls back to English silently, so
 * this check is what makes the gap loud.
 */
const layFamily: Family = (bundle) => familyPaths(bundle, "settings.theme.lay");

/**
 * The typography panel's copy.
 *
 * The panel is where a tenant picks the type, and its rows were English in
 * every session: the keys for the two sidebar sizes were missing from every
 * bundle, four of the ten languages had no typography copy at all, and the
 * font list had changed without the bundles following. A missing key falls
 * back to English silently, so this check is what makes the gap loud.
 */
const typoFamily: Family = (bundle) => familyPaths(bundle, "settings.theme.typo");

/**
 * The font names in the typography panel's option list.
 *
 * "Space Grotesk" and "JetBrains Mono" are the names the fonts are sold
 * under; translating them would be a misspelling, and a guard that convicted
 * them would be a guard nobody trusted. The two ordinary words of the same
 * list — "System" and "Custom" — are still checked.
 */
const FONT_NAME_PATHS = [
  "settings.theme.typo.opt.inter",
  "settings.theme.typo.opt.spaceGrotesk",
  "settings.theme.typo.opt.manrope",
  "settings.theme.typo.opt.instrumentSerif",
  "settings.theme.typo.opt.jetbrainsMono",
  "settings.theme.typo.opt.firaCode",
] as const;

/** Whether a path of the typography copy is a font's name rather than a word. */
function isFontName(path: string): boolean {
  return (FONT_NAME_PATHS as readonly string[]).includes(path);
}

/**
 * The keys of the typography copy that the panel actually asks for.
 *
 * Matched as a quoted literal, because the option list builds its keys as
 * values rather than as calls. A key in the bundle that the panel never asks
 * for is a sentence the panel can never show: the copy of a font the list
 * dropped.
 */
function requestedTypoKeys(): Set<string> {
  const keys = new Set<string>();
  for (const file of applicationSourceFiles()) {
    const code = withoutComments(readSource(file));
    for (const match of code.matchAll(/["'`](settings\.theme\.typo\.[A-Za-z0-9_.]+)["'`]/g)) {
      const key = match[1];
      if (key) keys.add(key);
    }
  }
  return keys;
}

/**
 * What is wrong with a family of labels, in every bundle.
 *
 * Three failures, one each: a label missing from a bundle falls back to English
 * silently, so an Italian reader is told about a turn in English; a label only
 * one language has is copy nobody reads; and a sentence that is still English
 * in a translated bundle is a sentence the reader of that language cannot read.
 */
async function labelOffenders(
  family: Family,
  translatable: (path: string) => boolean = () => true,
): Promise<{
  missing: string[];
  extra: string[];
  untranslated: string[];
}> {
  const loaded = await bundles();
  const english = loaded.en;
  if (!english) throw new Error("the English bundle is missing");

  const paths = family(english);
  const missing: string[] = [];
  const extra: string[] = [];
  const untranslated: string[] = [];

  for (const [locale, bundle] of Object.entries(loaded)) {
    for (const path of paths) {
      if (at(bundle, path) === undefined) missing.push(`${locale} — ${path}`);
    }
    for (const path of family(bundle)) {
      if (!paths.includes(path)) extra.push(`${locale} — ${path} is not in English`);
    }
    // English is the source, not a translation of itself.
    if (locale === "en") continue;
    for (const path of paths) {
      const value = at(english, path);
      // A name that is the same in every language — a font's name — is not a
      // sentence waiting to be translated, and the family says so.
      if (!translatable(path)) continue;
      // A single word may be the same word in two languages ("Tool", "Extra"),
      // but anything with more than one word is a sentence: a sentence that is
      // still English is a sentence the reader cannot read. The length the old
      // rule used as its proxy let a title such as "Guest quota reached"
      // through, and a title is exactly the sentence a reader reads first.
      if (typeof value === "string" && value.includes(" ") && at(bundle, path) === value) {
        untranslated.push(`${locale} — ${path}`);
      }
    }
  }

  return { missing, extra, untranslated };
}

/** The keys of the import page's copy that the application actually asks for. */
function requestedImportKeys(): string[] {
  const keys = new Set<string>();
  for (const file of applicationSourceFiles()) {
    const code = withoutComments(readSource(file));
    for (const match of code.matchAll(/data\.ingest\.([A-Za-z0-9_]+)/g)) {
      const key = match[1];
      if (key) keys.add(key);
    }
  }
  return [...keys];
}

/**
 * The keys of the quota dialog's copy that the application actually asks for.
 *
 * The same scan as the import page's, over the dialog's own family. A key in
 * the bundle that no source file asks for is a sentence the dialog can never
 * show, and it is the first place a rename leaves an orphan behind.
 */
function requestedQuotaKeys(): string[] {
  const keys = new Set<string>();
  for (const file of applicationSourceFiles()) {
    const code = withoutComments(readSource(file));
    for (const match of code.matchAll(/dialog\.quota\.([A-Za-z0-9_]+)/g)) {
      const key = match[1];
      if (key) keys.add(key);
    }
  }
  return [...keys];
}

/**
 * The keys of the preset editor's copy that the application actually asks for.
 *
 * Anchored on the call, so only a key read as `presets.<key>` counts: the
 * theme studio keeps a family of its own under a different parent, and a
 * family of its own is not this one's business.
 */
function requestedPresetKeys(): string[] {
  const keys = new Set<string>();
  for (const file of applicationSourceFiles()) {
    const code = withoutComments(readSource(file));
    for (const match of code.matchAll(/\bt\(\s*["'`]presets\.([A-Za-z0-9_]+)/g)) {
      const key = match[1];
      if (key) keys.add(key);
    }
  }
  return [...keys];
}

describe("the locale bundles", () => {
  it("carry no emoji in the copy of the import page", async () => {
    const offenders: string[] = [];
    for (const [locale, bundle] of Object.entries(await bundles())) {
      const ingest = at(bundle, "data.ingest");
      for (const path of stringPaths(ingest)) {
        const value = at(bundle, `data.ingest.${path}`);
        if (typeof value === "string" && EMOJI_PATTERN.test(value)) {
          offenders.push(`${locale}.data.ingest.${path} — ${value}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("carry the whole copy of the import page in every language", async () => {
    const loaded = await bundles();
    const english = loaded.en;
    if (!english) throw new Error("the English bundle is missing");

    const importPaths = stringPaths(at(english, "data.ingest")).map(
      (path) => `data.ingest.${path}`,
    );
    const offenders: string[] = [];
    for (const [locale, bundle] of Object.entries(loaded)) {
      for (const path of importPaths) {
        if (at(bundle, path) === undefined) offenders.push(`${locale} — ${path}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("say the same thing about the import page in every language", async () => {
    const loaded = await bundles();
    const english = loaded.en;
    if (!english) throw new Error("the English bundle is missing");

    const importPaths = stringPaths(at(english, "data.ingest")).map(
      (path) => `data.ingest.${path}`,
    );
    const offenders: string[] = [];
    for (const [locale, bundle] of Object.entries(loaded)) {
      const local = stringPaths(at(bundle, "data.ingest")).map((path) => `data.ingest.${path}`);
      for (const path of local) {
        if (!importPaths.includes(path)) offenders.push(`${locale} — ${path} is not in English`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("keep no copy of the import page that nothing reads", async () => {
    // A sentence in the bundle that no source file asks for is a sentence the
    // application can never show: it is dead copy, and it is the first place a
    // rename leaves an orphan behind.
    const english = (await bundles()).en;
    if (!english) throw new Error("the English bundle is missing");

    const requested = new Set(requestedImportKeys());
    const orphans = stringPaths(at(english, "data.ingest")).filter((path) => !requested.has(path));
    expect(orphans).toEqual([]);
  });
});

describe("the copy of the reasoning view", () => {
  it("carries every label of the view in every language", async () => {
    // A label that is missing from a bundle falls back to English silently, so
    // an Italian reader is told about a turn in English. This makes it loud.
    expect((await labelOffenders(traceFamily)).missing).toEqual([]);
  });

  it("keeps no label the English bundle does not have", async () => {
    // A label only one language has is copy nobody reads, and it is a sign that
    // two bundles have drifted.
    expect((await labelOffenders(traceFamily)).extra).toEqual([]);
  });

  it("translates the sentences of the view rather than copying them", async () => {
    expect((await labelOffenders(traceFamily)).untranslated).toEqual([]);
  });

  it("says nothing in the vocabulary of the graph", async () => {
    // The overview is the page written for a reader who does not know there is
    // a graph, and "Hops 1" was the chip almost every turn carried. A step is
    // what a person calls it; a hop is what the router calls it, and the wire
    // field keeps that name without the reader ever having to learn it.
    const english = (await bundles()).en;
    if (!english) throw new Error("the English bundle is missing");

    const offenders = traceFamily(english).filter((path) => {
      const value = at(english, path);
      return typeof value === "string" && /\bhops?\b/i.test(value);
    });
    expect(offenders).toEqual([]);
  });

  it("counts the steps inside the sentence in every language", async () => {
    // Both counted forms carry the number themselves. A label with the count
    // concatenated after it is a word order English happens to use and Japanese
    // does not, so the placeholder is what lets each language say it its own way.
    const loaded = await bundles();
    const offenders: string[] = [];
    for (const [locale, bundle] of Object.entries(loaded)) {
      for (const key of ["chat.traceHops_one", "chat.traceHops_other"]) {
        const value = at(bundle, key);
        if (typeof value !== "string" || !value.includes("{n}"))
          offenders.push(`${locale} — ${key}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe("the copy that names the tools", () => {
  it("carries every name and every sentence in every language", async () => {
    // The tool is the first thing the overview says about a turn. A missing
    // sentence puts an English one in front of an Italian reader, and a missing
    // label puts the machine id back in the rail.
    expect((await labelOffenders(toolFamily)).missing).toEqual([]);
  });

  it("keeps no name the English bundle does not have", async () => {
    expect((await labelOffenders(toolFamily)).extra).toEqual([]);
  });

  it("translates the sentences rather than copying them", async () => {
    expect((await labelOffenders(toolFamily)).untranslated).toEqual([]);
  });

  it("carries every key the label maps ask for", async () => {
    // The other direction, and the one that matters most: the maps are total
    // over the contract's vocabulary, so this is what proves the copy caught up
    // with a tool the contract added. Without it a new tool would render its
    // own key — "chat.toolWeather" — on the screen.
    const loaded = await bundles();
    const keys = [
      ...TOOL_NAMES.map((name) => TOOL_LABELS[name]),
      ...TOOL_NAMES.map((name) => TOOL_PLAIN_LABELS[name]),
      explainTool("a-tool-nobody-has").plainKey,
    ];
    const offenders: string[] = [];
    for (const key of keys) {
      for (const [locale, bundle] of Object.entries(loaded)) {
        if (typeof at(bundle, key) !== "string") offenders.push(`${locale} — ${key}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("says nothing in machine language", async () => {
    // No sentence may contain the identifier it stands for: a reader who is
    // told the turn ran "retrieve_structured" has been told nothing.
    const english = (await bundles()).en;
    if (!english) throw new Error("the English bundle is missing");
    const offenders: string[] = [];
    for (const name of TOOL_NAMES) {
      for (const key of [TOOL_LABELS[name], TOOL_PLAIN_LABELS[name]]) {
        const value = at(english, key);
        if (typeof value === "string" && value.includes(name)) offenders.push(`${key} — ${value}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

/**
 * The copy of a registration.
 *
 * The toast that answers a signup says the account has been received, and the
 * panel behind it says who has to approve it. The reader who has just typed an
 * email and a password is the one person who must not be left guessing what
 * happens next, and a key missing from a bundle falls back to English
 * silently — which is how the toast would greet an Italian reader in English.
 */
const registrationFamily: Family = () => [
  "auth.registrationReceived",
  "auth.pendingApprovalHeading",
  "auth.pendingApprovalBody",
  "auth.pendingInviteBody",
];

describe("the copy of a registration", () => {
  it("carries every sentence in every language", async () => {
    expect((await labelOffenders(registrationFamily)).missing).toEqual([]);
  });

  it("keeps no sentence the English bundle does not have", async () => {
    expect((await labelOffenders(registrationFamily)).extra).toEqual([]);
  });

  it("translates the sentences rather than copying them", async () => {
    expect((await labelOffenders(registrationFamily)).untranslated).toEqual([]);
  });
});

describe("the copy of the prompt anatomy", () => {
  it("carries every label of the anatomy in every language", async () => {
    // The anatomy is the operator's picture of the prompt: the bar of the
    // summary the turn read is named in the reader's language like every other
    // bar.
    expect((await labelOffenders(anatomyFamily)).missing).toEqual([]);
  });

  it("keeps no label the English bundle does not have", async () => {
    expect((await labelOffenders(anatomyFamily)).extra).toEqual([]);
  });

  it("names the unit every number on the page is counted in", async () => {
    // "Prompt: 8341" is a number an owner cannot act on. Characters and tokens
    // differ by roughly four times, and this is the page they read to decide
    // whether a prompt has grown too big. The keys always said chars; the
    // labels dropped it, and the anatomy's rows inherit the unit from its
    // heading rather than repeating it beside every bar.
    const english = (await bundles()).en;
    if (!english) throw new Error("the English bundle is missing");

    const offenders = [
      "chat.reasoningPromptChars",
      "chat.reasoningResponseChars",
      "chat.reasoningAnatomy",
    ].filter((key) => {
      const value = at(english, key);
      return typeof value !== "string" || !/char/i.test(value);
    });
    expect(offenders).toEqual([]);
  });
});

/**
 * The families of copy the reasoning panel owns.
 *
 * The panel is the reasoning view and the inspector merged, so its copy came
 * from two places and a merge is exactly where a label is left behind: the
 * component that read it is gone and the sentence stays in ten bundles. These
 * are the prefixes it owns; the rest of the chat's copy belongs to other
 * surfaces and is not this test's business.
 */
const REASONING_FAMILIES = [
  "reasoning",
  "trace",
  "tool",
  "node",
  "viewEnvironment",
  "rawAudit",
  "selfHealing",
] as const;

/** Whether a chat key belongs to the reasoning panel. */
function isReasoningKey(key: string): boolean {
  return REASONING_FAMILIES.some((family) => key.startsWith(family));
}

/**
 * The chat keys the application asks for, by name.
 *
 * Matched as a quoted literal rather than as a call, because half of them are
 * values in a total label map — `Record<ToolName, string>` — which a scan of
 * `t("…")` would miss entirely. Nothing in this namespace builds a key at
 * runtime, so the literals are the whole of it.
 */
function requestedChatKeys(): Set<string> {
  const keys = new Set<string>();
  for (const file of applicationSourceFiles()) {
    const code = withoutComments(readSource(file));
    for (const match of code.matchAll(/["'`](chat\.[A-Za-z0-9_]+)["'`]/g)) {
      const key = match[1];
      if (key) keys.add(key.slice("chat.".length));
    }
  }
  return keys;
}

describe("the copy of the reasoning panel", () => {
  it("keeps no label of the merged views that nothing reads", async () => {
    // Two views became one. A sentence whose component was deleted is a
    // sentence the panel can never show, in ten languages at once.
    const english = (await bundles()).en;
    if (!english) throw new Error("the English bundle is missing");

    const requested = requestedChatKeys();
    const chat = at(english, "chat") as Record<string, unknown>;
    const orphans = Object.keys(chat).filter((key) => isReasoningKey(key) && !requested.has(key));
    expect(orphans).toEqual([]);
  });

  it("carries every label the merged views ask for", async () => {
    // The other direction: a key the panel reads and no bundle carries is a key
    // the screen shows as itself — "chat.reasoningOverview" — to the reader.
    const loaded = await bundles();
    const offenders: string[] = [];
    for (const key of requestedChatKeys()) {
      if (!isReasoningKey(key)) continue;
      for (const [locale, bundle] of Object.entries(loaded)) {
        if (at(bundle, `chat.${key}`) === undefined) offenders.push(`${locale} — chat.${key}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

/**
 * The conversation list's copy.
 *
 * The sidebar's list of saved conversations, including the row that loads the
 * next page of them and the two toasts that answer a rename or a delete the
 * backend refused. Named rather than matched by prefix: these keys share no
 * stem, and a prefix wide enough to catch them would catch the composer's copy
 * as well.
 */
const HISTORY_KEYS = [
  "conversations",
  "loadingConversations",
  "initializingConversation",
  "addConversation",
  "noConversations",
  "newConversation",
  "rename",
  "conversationOptions",
  "loadMoreConversations_one",
  "loadMoreConversations_other",
  "deleteConversationFailed",
  "renameConversationFailed",
] as const;

const historyFamily: Family = () => HISTORY_KEYS.map((key) => `chat.${key}`);

describe("the copy of the conversation list", () => {
  it("carries every label of the list in every language", async () => {
    expect((await labelOffenders(historyFamily)).missing).toEqual([]);
  });

  it("translates the sentences rather than copying them", async () => {
    expect((await labelOffenders(historyFamily)).untranslated).toEqual([]);
  });

  it("counts the conversations left inside the sentence in every language", async () => {
    // The count belongs inside the sentence, not concatenated after it: that
    // is a word order English happens to use and Japanese does not.
    const loaded = await bundles();
    const offenders: string[] = [];
    for (const [locale, bundle] of Object.entries(loaded)) {
      for (const key of ["chat.loadMoreConversations_one", "chat.loadMoreConversations_other"]) {
        const value = at(bundle, key);
        if (typeof value !== "string" || !value.includes("{n}"))
          offenders.push(`${locale} — ${key}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("keeps no label of the list that nothing reads", async () => {
    const requested = requestedChatKeys();
    const orphans = HISTORY_KEYS.filter((key) => !requested.has(key));
    expect(orphans).toEqual([]);
  });
});

/**
 * The workspace's own chrome.
 *
 * The control that opens and closes the panel is the first thing a reader
 * touches in the workspace, and the profile row is how they find out who the
 * workspace thinks they are. Both were written into the markup — the toggle in
 * English, the guest's name in Italian — so nine of the ten languages were told
 * what the button does in a language they may not read. A screen reader reads
 * those names aloud, and the avatar's tooltip shows one on hover: it is copy,
 * not a developer's note. The profile card's theme switch is the same case: its
 * tooltip names the mode it switches to, in the reader's language.
 */
const chromeFamily: Family = () => [
  "nav.toggleSidebar",
  "auth.account",
  "auth.guest",
  "nav.themeToLight",
  "nav.themeToDark",
];

describe("the copy of the workspace chrome", () => {
  it("carries every name in every language", async () => {
    expect((await labelOffenders(chromeFamily)).missing).toEqual([]);
  });

  it("translates the names rather than copying them", async () => {
    expect((await labelOffenders(chromeFamily)).untranslated).toEqual([]);
  });

  it("reads the names from the bundle rather than writing them into the markup", async () => {
    const offenders: string[] = [];
    for (const file of applicationSourceFiles()) {
      const code = withoutComments(readSource(file));
      if (/["'](Toggle Sidebar|Ospite)["']/.test(code)) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });
});

describe("the copy of the agent section", () => {
  it("carries every label and description in every language", async () => {
    // A capability toggle is a decision the reader makes about their own data.
    // A description that falls back to English leaves them making it blind.
    expect((await labelOffenders(agentFamily)).missing).toEqual([]);
  });

  it("keeps no label the English bundle does not have", async () => {
    expect((await labelOffenders(agentFamily)).extra).toEqual([]);
  });

  it("translates the descriptions rather than copying them", async () => {
    expect((await labelOffenders(agentFamily)).untranslated).toEqual([]);
  });
});

describe("the copy of the ERP approval card", () => {
  it("carries every label in every language", async () => {
    expect((await labelOffenders(erpApprovalFamily)).missing).toEqual([]);
  });

  it("keeps no label the English bundle does not have", async () => {
    expect((await labelOffenders(erpApprovalFamily)).extra).toEqual([]);
  });

  it("translates the sentences rather than copying them", async () => {
    expect((await labelOffenders(erpApprovalFamily)).untranslated).toEqual([]);
  });
});

describe("the copy of the record inspector", () => {
  it("carries every label in every language", async () => {
    expect((await labelOffenders(dataCellFamily)).missing).toEqual([]);
  });

  it("keeps no label the English bundle does not have", async () => {
    expect((await labelOffenders(dataCellFamily)).extra).toEqual([]);
  });

  it("translates the sentences rather than copying them", async () => {
    expect((await labelOffenders(dataCellFamily)).untranslated).toEqual([]);
  });
});

describe("the copy of a failed ERP write", () => {
  it("carries a sentence for every code the adapter can fail with", async () => {
    const loaded = await bundles();
    const offenders: string[] = [];
    for (const code of ERP_ERROR_CODES) {
      for (const [locale, bundle] of Object.entries(loaded)) {
        if (typeof at(bundle, `chat.erpErrors.${code}`) !== "string")
          offenders.push(`${locale} — chat.erpErrors.${code}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("carries every sentence in every language", async () => {
    expect((await labelOffenders(erpErrorsFamily)).missing).toEqual([]);
  });

  it("keeps no sentence the English bundle does not have", async () => {
    expect((await labelOffenders(erpErrorsFamily)).extra).toEqual([]);
  });

  it("translates the sentences rather than copying them", async () => {
    expect((await labelOffenders(erpErrorsFamily)).untranslated).toEqual([]);
  });
});

describe("the copy of the quota dialog", () => {
  it("is in the English bundle to begin with", async () => {
    // A family with no copy is not a family: the dialog would fall back to the
    // key itself and put "dialog.quota.title" on the screen.
    const english = (await bundles()).en;
    if (!english) throw new Error("the English bundle is missing");
    expect(familyPaths(english, "dialog.quota").length).toBeGreaterThan(0);
  });

  it("carries every label of the dialog in every language", async () => {
    // The dialog answers a turn that was refused. A reader who is told about
    // the quota in English is a reader who is told half the story.
    expect((await labelOffenders(quotaFamily)).missing).toEqual([]);
  });

  it("keeps no label the English bundle does not have", async () => {
    expect((await labelOffenders(quotaFamily)).extra).toEqual([]);
  });

  it("translates the sentences of the dialog rather than copying them", async () => {
    expect((await labelOffenders(quotaFamily)).untranslated).toEqual([]);
  });

  it("keeps no copy of the dialog that nothing reads", async () => {
    const english = (await bundles()).en;
    if (!english) throw new Error("the English bundle is missing");

    const requested = new Set(requestedQuotaKeys());
    const orphans = familyPaths(english, "dialog.quota")
      .map((path) => path.slice("dialog.quota.".length))
      .filter((key) => !requested.has(key));
    expect(orphans).toEqual([]);
  });

  it("carries every key the dialog asks for", async () => {
    // The other direction of the same rule. The case above finds a key that is
    // in the bundle and read by nothing; this one finds a key that is read and
    // in no bundle at all — a renamed key, before the bundles are told. The
    // dialog would show the key itself, "dialog.quota.title", on the screen.
    const loaded = await bundles();
    const offenders: string[] = [];
    for (const key of requestedQuotaKeys()) {
      for (const [locale, bundle] of Object.entries(loaded)) {
        if (at(bundle, `dialog.quota.${key}`) === undefined) {
          offenders.push(`${locale} — dialog.quota.${key}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe("the copy of the preset editor", () => {
  it("is in the English bundle to begin with", async () => {
    const english = (await bundles()).en;
    if (!english) throw new Error("the English bundle is missing");
    expect(familyPaths(english, "presets").length).toBeGreaterThan(0);
  });

  it("carries every label of the editor in every language", async () => {
    // The editor is how a tenant reads their own graph. A button that says
    // "Canvas" in English inside an Italian session is a button half the
    // readers cannot use.
    expect((await labelOffenders(presetsFamily)).missing).toEqual([]);
  });

  it("keeps no label the English bundle does not have", async () => {
    expect((await labelOffenders(presetsFamily)).extra).toEqual([]);
  });

  it("translates the sentences of the editor rather than copying them", async () => {
    expect((await labelOffenders(presetsFamily)).untranslated).toEqual([]);
  });

  it("keeps no copy of the editor that nothing reads", async () => {
    const english = (await bundles()).en;
    if (!english) throw new Error("the English bundle is missing");

    const requested = new Set(requestedPresetKeys());
    const orphans = familyPaths(english, "presets")
      .map((path) => path.slice("presets.".length))
      .filter((key) => !requested.has(key));
    expect(orphans).toEqual([]);
  });

  it("carries every key the editor asks for", async () => {
    // The other direction: a key the source reads and no bundle carries is a
    // key the screen shows as itself, "presets.canvas", to the reader.
    const loaded = await bundles();
    const offenders: string[] = [];
    for (const key of requestedPresetKeys()) {
      for (const [locale, bundle] of Object.entries(loaded)) {
        if (at(bundle, `presets.${key}`) === undefined) {
          offenders.push(`${locale} — presets.${key}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe("the copy of a request that outran its budget", () => {
  it("is in every language", async () => {
    expect((await labelOffenders(deadlineFamily)).missing).toEqual([]);
  });

  it("is translated rather than copied", async () => {
    expect((await labelOffenders(deadlineFamily)).untranslated).toEqual([]);
  });
});

describe("the copy of the layout panel", () => {
  it("is in every language", async () => {
    expect((await labelOffenders(layFamily)).missing).toEqual([]);
  });

  it("keeps no label the English bundle does not have", async () => {
    expect((await labelOffenders(layFamily)).extra).toEqual([]);
  });

  it("is translated rather than copied", async () => {
    expect((await labelOffenders(layFamily)).untranslated).toEqual([]);
  });
});

describe("the copy of the depth rows", () => {
  it("is in every language", async () => {
    // The rows are the theme editor's only depth controls, and their labels
    // were English in every session. A key missing from a bundle falls back to
    // English silently, so this makes the gap loud.
    expect((await labelOffenders(elevationFamily)).missing).toEqual([]);
  });

  it("is translated rather than copied", async () => {
    expect((await labelOffenders(elevationFamily)).untranslated).toEqual([]);
  });
});

describe("the copy of the typography panel", () => {
  it("carries every label of the panel in every language", async () => {
    // The panel is where a tenant picks the type of the whole application, and
    // its rows were English in every session. A label that falls back to
    // English asks an Italian reader to choose a font in a language they may
    // not read.
    expect((await labelOffenders(typoFamily)).missing).toEqual([]);
  });

  it("keeps no label the English bundle does not have", async () => {
    // A label only one language has is copy nobody reads, and it is a sign
    // that two bundles have drifted.
    expect((await labelOffenders(typoFamily)).extra).toEqual([]);
  });

  it("translates the sentences rather than copying them", async () => {
    // The font names are exempt: they are names in every language.
    expect((await labelOffenders(typoFamily, (path) => !isFontName(path))).untranslated).toEqual(
      [],
    );
  });

  it("keeps no copy of the panel that nothing reads", async () => {
    // A key in the bundle that the panel never asks for is a sentence the
    // panel can never show: the copy of a font the list dropped.
    const english = (await bundles()).en;
    if (!english) throw new Error("the English bundle is missing");

    const requested = requestedTypoKeys();
    const orphans = typoFamily(english).filter((path) => !requested.has(path));
    expect(orphans).toEqual([]);
  });
});

describe("the copy of the component styles", () => {
  it("carries every name of the selects in every language", async () => {
    expect((await labelOffenders(compOptionsFamily)).missing).toEqual([]);
  });

  it("keeps no name the English bundle does not have", async () => {
    expect((await labelOffenders(compOptionsFamily)).extra).toEqual([]);
  });

  it("translates the names rather than copying them", async () => {
    expect((await labelOffenders(compOptionsFamily)).untranslated).toEqual([]);
  });
});
