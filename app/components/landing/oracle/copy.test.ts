/**
 * copy.test.ts — the parsers that stand between a locale file and a display.
 *
 * Every one of these runs inside render, on a string a translator may have
 * edited. They are total on purpose: malformed JSON, JSON that is not an array,
 * or a missing key must all fall back rather than throw, because a broken
 * locale should cost a demo card, not the page.
 */

import { describe, expect, it } from "bun:test";
import {
  parseCatalogue,
  parseDocuments,
  parseList,
  parseTable,
  parseTickets,
  type CatalogueItem,
  type DocumentItem,
  type TicketItem,
} from "./copy";

const GARBAGE = ["", "not json", "{}", '"a string"', "42", "null", '{"a":1}'];

describe("parseList", () => {
  it("reads a JSON array", () => {
    expect(parseList('["a","b"]', ["fallback"])).toEqual(["a", "b"]);
  });

  it("falls back for anything that is not an array", () => {
    for (const raw of GARBAGE) expect(parseList(raw, ["fallback"])).toEqual(["fallback"]);
  });

  it("does not fall back for an empty array", () => {
    expect(parseList("[]", ["fallback"])).toEqual([]);
  });
});

describe("parseTable", () => {
  it("reads a table of rows", () => {
    expect(parseTable('[["a","b"],["c","d"]]', [])).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("falls back for anything that is not an array", () => {
    for (const raw of GARBAGE) expect(parseTable(raw, [["fallback"]])).toEqual([["fallback"]]);
  });
});

describe("parseCatalogue", () => {
  const fallback: CatalogueItem[] = [
    { name: "f", brand: "b", price: 1, rating: 1, tag: "t", margin: 0 },
  ];

  it("reads catalogue items", () => {
    const raw = JSON.stringify(fallback);
    expect(parseCatalogue(raw, [])).toEqual(fallback);
  });

  it("falls back for anything that is not an array", () => {
    for (const raw of GARBAGE) expect(parseCatalogue(raw, fallback)).toEqual(fallback);
  });
});

describe("parseDocuments", () => {
  const fallback: DocumentItem[] = [
    { file: "f.pdf", page: "1", text: "t", mark: "m", verdict: "v", wins: true },
  ];

  it("reads document citations", () => {
    const raw = JSON.stringify(fallback);
    expect(parseDocuments(raw, [])).toEqual(fallback);
  });

  it("falls back for anything that is not an array", () => {
    for (const raw of GARBAGE) expect(parseDocuments(raw, fallback)).toEqual(fallback);
  });
});

describe("parseTickets", () => {
  const fallback: TicketItem[] = [{ id: "T-1", subject: "s", sev: "high", cost: "1k" }];

  it("reads ticket rows", () => {
    const raw = JSON.stringify(fallback);
    expect(parseTickets(raw, [])).toEqual(fallback);
  });

  it("falls back for anything that is not an array", () => {
    for (const raw of GARBAGE) expect(parseTickets(raw, fallback)).toEqual(fallback);
  });
});
