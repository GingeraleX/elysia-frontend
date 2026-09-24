/**
 * guest-read-only-curtain.test.tsx — the freeze a guest sees over a page.
 *
 * Three pages freeze for a guest: the import page, the configuration and the
 * theme. The freeze used to be written three times — the same overlay, the same
 * band, the same sentence — and the copies drifted: the theme page read its
 * own English fallback while the other two read the bundle, so a German guest
 * saw three different things depending on the page.
 *
 * The second property is the reason the curtain is one component: it is written
 * once. A page that wants the freeze asks for it; a page that inlines its own
 * copy is the drift this test exists to prevent.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";

import {
  applicationSourceFiles,
  importersOf,
  readSource,
  withoutComments,
} from "../../tests/support/source-scan";
import { LOCALES } from "@/lib/i18n/locales";
import { GuestReadOnlyCurtain } from "./guest-read-only-curtain";

/** The pages that freeze for a guest. */
const CURTAIN_PAGES = [
  "src/views/import-data-page.tsx",
  "src/views/settings-page.tsx",
  "src/views/theme-page.tsx",
] as const;

/**
 * A mark of the curtain's own markup.
 *
 * It is the frost's whole class list rather than one utility of it: the blur
 * alone is used by the glass panels of the chat, and a marker that several
 * files carry would convict them for having a backdrop.
 */
const FROST = "inset-0 z-20 bg-background/60 backdrop-blur-xl";

const html = renderToStaticMarkup(<GuestReadOnlyCurtain />);

describe("GuestReadOnlyCurtain", () => {
  it("puts a frost over the page that cannot be reached through", () => {
    // The frost is what makes the page read as untouchable, and it is also
    // what eats the pointer events: without it a guest could still click.
    expect(html).toContain(FROST);
  });

  it("pins the explanation above the frost so the sentence stays crisp", () => {
    // The banner is out of flow and at a higher layer than the frost, so the
    // reader sees sharp text on a blurred page rather than blurred text.
    expect(html).toContain("z-30");
    expect(html).toContain("z-20");
  });

  it("says in the reader's language that the page is read-only", () => {
    // The sentence comes from the bundles, so a language that has one reads it
    // in that language. Without a provider the context hands back the key,
    // which is what this asserts: the copy is looked up, not written in.
    expect(html).toContain("settings.guestReadOnly");
  });
});

describe("the guest curtain", () => {
  it("is used by every page that freezes for a guest", () => {
    const importers = importersOf("src/components/guest-read-only-curtain.tsx");
    const offenders = CURTAIN_PAGES.filter((page) => !importers.includes(page));
    expect(offenders).toEqual([]);
  });

  it("says the same thing in every language", async () => {
    // The curtain is read on three pages by every guest. A language that has
    // no sentence of its own falls back to English silently, so a German guest
    // reads an English banner while the rest of the application speaks German
    // — and nothing else in the codebase would notice.
    const offenders: string[] = [];
    for (const locale of LOCALES) {
      const bundle = (await Bun.file(`locales/${locale}.json`).json()) as Record<string, unknown>;
      const settings = bundle.settings as Record<string, unknown> | undefined;
      if (typeof settings?.guestReadOnly !== "string") offenders.push(locale);
    }
    expect(offenders).toEqual([]);
  });

  it("is written once", () => {
    // The frost is the curtain's own markup. A second copy of it is a second
    // appearance of the freeze, and the two will drift.
    const offenders: string[] = [];
    for (const file of applicationSourceFiles()) {
      if (file === "src/components/guest-read-only-curtain.tsx") continue;
      if (withoutComments(readSource(file)).includes(FROST)) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });
});
