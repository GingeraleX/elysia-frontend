/**
 * content.test.ts — the page's editorial skeleton.
 *
 * The nav, the case list, the closing stats and the marquee fallback used to be
 * four inline literals, which is how a duplicate number or a forgotten anchor
 * happens: nothing to compare against. As one table they can be compared — to
 * themselves (numbers sequential, anchors unique) and to the copy they name,
 * which is the half of the pair that lives in the locale files.
 */

import { describe, expect, it } from "bun:test";
import en from "../../../locales/en.json";
import { CTA_STATS, MARQUEE_FALLBACK, NAV_LINKS, USE_CASE_SLOTS } from "./content";

const landing = en.landing as Record<string, string>;

const numbers = (count: number) =>
  Array.from({ length: count }, (_, i) => String(i + 1).padStart(2, "0"));

const copyKey = (key: string) => key.replace(/^landing\./, "");

describe("the nav", () => {
  it("links the four sections, in reading order", () => {
    expect(NAV_LINKS.map((link) => link.href)).toEqual([
      "#manifesto",
      "#platform",
      "#use-cases",
      "#cta",
    ]);
    expect(NAV_LINKS.map((link) => link.n)).toEqual(numbers(4));
  });

  it("names copy that exists", () => {
    for (const link of NAV_LINKS) expect(landing[copyKey(link.labelKey)]).toBeTruthy();
  });
});

describe("the use cases", () => {
  it("numbers the rows 01..04 with no gaps", () => {
    expect(USE_CASE_SLOTS.map((slot) => slot.n)).toEqual(numbers(4));
  });

  it("names three pieces of copy per row, all distinct", () => {
    const keys = USE_CASE_SLOTS.flatMap((slot) => [slot.tagKey, slot.titleKey, slot.bodyKey]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) expect(landing[copyKey(key)]).toBeTruthy();
  });
});

describe("the closing stats", () => {
  it("makes four claims, each with its own label and note", () => {
    expect(CTA_STATS).toHaveLength(4);
    const keys = CTA_STATS.flatMap((stat) => [stat.labelKey, stat.noteKey]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) expect(landing[copyKey(key)]).toBeTruthy();
  });

  it("does not repeat a number", () => {
    const values = CTA_STATS.map((stat) => stat.value);
    expect(new Set(values).size).toBe(values.length);
    expect(values.every((value) => value.trim().length > 0)).toBe(true);
  });
});

describe("the marquee fallback", () => {
  it("offers a list a translator can start from", () => {
    expect(MARQUEE_FALLBACK.length).toBeGreaterThanOrEqual(8);
    expect(new Set(MARQUEE_FALLBACK).size).toBe(MARQUEE_FALLBACK.length);
    for (const item of MARQUEE_FALLBACK) expect(item.trim()).toBe(item);
  });
});
