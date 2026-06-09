/**
 * model-defaults.test.ts — the four fallback tables.
 *
 * These are data, so there is nothing to "do" — but bad data here is invisible
 * until a tenant picks that model: a max context below its own default makes the
 * selector offer nothing but an impossible choice, and an alias that exists in
 * one table and not another silently loses part of its row. The tests below hold
 * the tables against each other.
 */

import { describe, expect, it } from "bun:test";
import { entry } from "@/lib/narrow";
import {
  ALIAS_DEFAULT_CTX,
  ALIAS_DEFAULT_TEMP,
  ALIAS_KV_PER_KTOKEN,
  ALIAS_MAX_CTX,
  CTX_OPTIONS,
} from "./model-defaults";

const aliases = (table: Record<string, number>): string[] => Object.keys(table);
const isPowerOfTwo = (value: number): boolean => Number.isInteger(Math.log2(value));

/** The two aliases that only exist as a slot variant, so they have no ceiling. */
const SLOT_VARIANTS = ["gemma-4-e2b-flash", "gemma-4-e4b-brain"];

describe("the context ladder", () => {
  it("is powers of two, ascending, up to 256k", () => {
    const values = CTX_OPTIONS.map((option) => option.v);
    expect(values).toEqual([...values].sort((left, right) => left - right));
    for (const value of values) expect(isPowerOfTwo(value)).toBe(true);
    expect(values[0]).toBe(2048);
    expect(values[values.length - 1]).toBe(262144);
  });

  it("labels each step with its k count", () => {
    for (const { v, l } of CTX_OPTIONS) {
      expect(l).toBe(`${v / 1024}k`);
    }
  });
});

describe("the max-context table", () => {
  it("never exceeds what the selector can express", () => {
    const ladder = new Set(CTX_OPTIONS.map((option) => option.v));
    for (const alias of aliases(ALIAS_MAX_CTX)) {
      expect(ladder.has(entry(ALIAS_MAX_CTX, alias))).toBe(true);
    }
  });

  it("always allows the alias's own default", () => {
    for (const alias of aliases(ALIAS_MAX_CTX)) {
      expect(entry(ALIAS_MAX_CTX, alias)).toBeGreaterThanOrEqual(entry(ALIAS_DEFAULT_CTX, alias));
    }
  });
});

describe("the default-context table", () => {
  it("only offers sizes the selector can express", () => {
    const ladder = new Set(CTX_OPTIONS.map((option) => option.v));
    for (const alias of aliases(ALIAS_DEFAULT_CTX)) {
      expect(ladder.has(entry(ALIAS_DEFAULT_CTX, alias))).toBe(true);
    }
  });

  it("carries only the two documented slot variants without a ceiling", () => {
    // Every other alias must have a row in the max table, or the selector would
    // cap it at the generic 32k.
    const withoutCeiling = aliases(ALIAS_DEFAULT_CTX).filter((alias) => !(alias in ALIAS_MAX_CTX));
    expect(withoutCeiling.sort()).toEqual([...SLOT_VARIANTS].sort());
  });
});

describe("the temperature table", () => {
  it("stays inside what a sampler can use", () => {
    for (const alias of aliases(ALIAS_DEFAULT_TEMP)) {
      expect(ALIAS_DEFAULT_TEMP[alias]).toBeGreaterThanOrEqual(0);
      expect(ALIAS_DEFAULT_TEMP[alias]).toBeLessThanOrEqual(2);
    }
  });

  it("covers exactly the aliases the context tables know", () => {
    expect(aliases(ALIAS_DEFAULT_TEMP).sort()).toEqual(aliases(ALIAS_MAX_CTX).sort());
  });
});

describe("the KV-cost table", () => {
  it("is finite and positive for every alias it lists", () => {
    for (const alias of aliases(ALIAS_KV_PER_KTOKEN)) {
      expect(ALIAS_KV_PER_KTOKEN[alias]).toBeGreaterThan(0);
      expect(ALIAS_KV_PER_KTOKEN[alias]).toBeLessThan(1);
    }
  });

  it("covers exactly the aliases the max table knows", () => {
    // A model without a KV row shows no cost at all, which reads as "free".
    expect(aliases(ALIAS_KV_PER_KTOKEN).sort()).toEqual(aliases(ALIAS_MAX_CTX).sort());
  });
});
