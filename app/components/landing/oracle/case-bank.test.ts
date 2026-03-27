/**
 * case-bank.test.ts — the twelve-case contract, and its copy side.
 *
 * The bank and the locale files are two halves of one table: the bank says how
 * many cases exist and which side of the wall each lives on, the copy says what
 * each one asks. Nothing in the type system connects them — a thirteenth case
 * added here renders an empty card rather than failing to compile — so this is
 * where drift is caught.
 */

import { describe, expect, it } from "bun:test";
import en from "../../../../locales/en.json";
import italian from "../../../../locales/it.json";
import { nextOracleIdx, ORACLE_COUNT, ORACLE_SCOPES, ORACLE_UNVERIFIED } from "./case-bank";

/** Everything the chat renders for one case; missing any of them is a blank spot. */
const CASE_FIELDS = [
  "Question",
  "Lead",
  "Highlight",
  "Tail",
  "Trace",
  "Role",
  "Scope",
  "Eval",
  "Sources",
  "ChartTitle",
  "ChartDesc",
  "ChartChips",
  "Metric",
  "Unit",
  "ChartAxis",
  "ChartFlag",
];

describe("the case bank", () => {
  it("gives every case a scope", () => {
    expect(ORACLE_SCOPES).toHaveLength(ORACLE_COUNT);
    for (const scope of ORACLE_SCOPES) {
      expect(["private", "public", "hybrid"]).toContain(scope);
    }
  });

  it("only marks cases that exist as unverified", () => {
    for (const idx of ORACLE_UNVERIFIED) {
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(ORACLE_COUNT);
    }
  });

  it("sends exactly one case outside the building", () => {
    // The page's promise is that almost everything runs on data that never
    // leaves; one case joins a public price list to a private cost.
    const outside = ORACLE_SCOPES.filter((scope) => scope !== "private");
    expect(outside).toEqual(["hybrid"]);
  });

  it("leaves only the forecast unverified", () => {
    // The one case whose answer cannot be checked against data is the one that
    // looks forward — a projection past the last real month. If a case is added
    // after it, this pairing has to be revisited rather than silently kept.
    expect([...ORACLE_UNVERIFIED]).toEqual([ORACLE_COUNT - 1]);
    expect(ORACLE_SCOPES[ORACLE_COUNT - 1]).toBe("private");
  });
});

describe("nextOracleIdx", () => {
  it("never repeats the case currently on screen", () => {
    for (let from = 0; from < ORACLE_COUNT; from += 1) {
      for (let attempt = 0; attempt < 200; attempt += 1) {
        const next = nextOracleIdx(from);
        expect(next).not.toBe(from);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThan(ORACLE_COUNT);
      }
    }
  });

  it("can reach every other case", () => {
    const seen = new Set<number>();
    for (let attempt = 0; attempt < 2000; attempt += 1) seen.add(nextOracleIdx(0));
    expect(seen.size).toBe(ORACLE_COUNT - 1);
  });
});

describe.each([
  ["en", en],
  ["it", italian],
] as const)("the %s copy", (_locale, copy) => {
  const landing = (copy as { landing: Record<string, string> }).landing;

  it("answers every case the bank offers", () => {
    const missing: string[] = [];
    for (let n = 1; n <= ORACLE_COUNT; n += 1) {
      for (const field of CASE_FIELDS) {
        const key = `oracle${n}${field}`;
        if (typeof landing[key] !== "string" || landing[key].length === 0) {
          missing.push(key);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("states a scope for every case", () => {
    for (let n = 1; n <= ORACLE_COUNT; n += 1) {
      expect(landing[`oracle${n}Scope`]).toBeTruthy();
    }
  });

  it("gives the unverified case the copy that admits it", () => {
    // The one case the data cannot settle carries the vote instead of a score.
    for (const idx of ORACLE_UNVERIFIED) {
      expect(landing[`oracle${idx + 1}Eval`]).toBeTruthy();
    }
  });
});
