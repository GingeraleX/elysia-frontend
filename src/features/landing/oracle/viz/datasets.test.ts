/**
 * datasets.test.ts — the mock evidence, held to the claim each case makes.
 *
 * These numbers are not decoration: every one of them is the proof of the
 * sentence beside it. The case says one account defaults on its own margin
 * while its revenue rank looks healthy; the chart can only say that if the rows
 * still contain exactly one such account. Asserting the claims instead of the
 * values means a designer moving a bar for layout still has to keep the story
 * true.
 */

import { describe, expect, it } from "bun:test";
import {
  CHURN_CURVES,
  CHURN_RISK,
  CHURN_TERMINALS,
  FORECAST_SPLIT,
  LEVERAGE_DOTS,
  LINE_MARGIN_ROWS,
  MARGIN_ROWS,
  OUR_PRICE,
  PRICE_HISTOGRAM_COUNTS,
  PRICE_HISTOGRAM_WIN_RATE,
  PUBLISHED_PRICES,
} from "./datasets";

describe("01 · the cost-to-serve inversion", () => {
  it("has exactly one account running at a loss, and it is the inverted one", () => {
    const negative = MARGIN_ROWS.filter((row) => row.v < 0);
    expect(negative).toHaveLength(1);

    const inverted = MARGIN_ROWS.filter((row) => row.to > row.from * 3);
    expect(inverted).toEqual(negative);
  });

  it("ranks every account at least once", () => {
    const ranks = MARGIN_ROWS.flatMap((row) => [row.from, row.to]);
    expect(ranks.every((rank) => Number.isInteger(rank) && rank >= 1)).toBe(true);
  });
});

describe("02 · the churn precursor", () => {
  it("draws one curve, one terminal and one score per account", () => {
    expect(CHURN_CURVES).toHaveLength(3);
    expect(CHURN_TERMINALS).toHaveLength(CHURN_CURVES.length);
    expect(CHURN_RISK).toHaveLength(CHURN_CURVES.length);
  });

  it("starts every curve on the same axis", () => {
    for (const curve of CHURN_CURVES) expect(curve.startsWith("M0,")).toBe(true);
    expect(new Set(CHURN_CURVES).size).toBe(CHURN_CURVES.length);
  });

  it("scores risk as a percentage that falls along the list", () => {
    expect(CHURN_RISK.every((risk) => risk > 0 && risk <= 100)).toBe(true);
    expect([...CHURN_RISK].sort((a, b) => b - a)).toEqual(CHURN_RISK);
  });
});

describe("04 · the leverage quadrant", () => {
  it("puts every candidate inside the plot", () => {
    for (const dot of LEVERAGE_DOTS) {
      expect(dot.x).toBeGreaterThanOrEqual(0);
      expect(dot.x).toBeLessThanOrEqual(1);
      expect(dot.y).toBeGreaterThanOrEqual(0);
      expect(dot.y).toBeLessThanOrEqual(1);
    }
  });

  it("marks exactly one candidate as the answer", () => {
    expect(LEVERAGE_DOTS.filter((dot) => dot.winner)).toHaveLength(1);
  });

  it("puts the answer in the cheap-and-effective corner", () => {
    const winner = LEVERAGE_DOTS.find((dot) => dot.winner);
    const others = LEVERAGE_DOTS.filter((dot) => !dot.winner);
    expect(winner).toBeDefined();
    if (!winner) return;
    for (const other of others) {
      expect(winner.x).toBeLessThan(other.x); // less effort than every alternative
      expect(winner.y).toBeGreaterThan(other.y); // more impact than every alternative
    }
  });
});

describe("05 · margin against growth", () => {
  it("names each account once", () => {
    const names = LINE_MARGIN_ROWS.map((row) => row.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toHaveLength(6);
  });

  it("highlights the one line that is losing on both axes", () => {
    // the chart paints index 4 in error colours; that row must be the one that
    // shrinks revenue AND margin, or the highlight points at nothing
    const worst = LINE_MARGIN_ROWS.flatMap((row, i) =>
      row.margin < 0 && row.growth < 0 ? [i] : [],
    );
    expect(worst).toEqual([4]);
  });
});

describe("06 · the price-position histogram", () => {
  it("bins the same number of deals and win rates", () => {
    expect(PRICE_HISTOGRAM_COUNTS).toHaveLength(10);
    expect(PRICE_HISTOGRAM_WIN_RATE).toHaveLength(PRICE_HISTOGRAM_COUNTS.length);
  });

  it("counts whole, non-negative deals", () => {
    for (const count of PRICE_HISTOGRAM_COUNTS) {
      expect(Number.isInteger(count)).toBe(true);
      expect(count).toBeGreaterThanOrEqual(0);
    }
  });

  it("shows winning getting harder as the price rises", () => {
    expect(PRICE_HISTOGRAM_WIN_RATE.every((rate) => rate >= 0 && rate <= 100)).toBe(true);
    expect([...PRICE_HISTOGRAM_WIN_RATE].sort((a, b) => b - a)).toEqual(PRICE_HISTOGRAM_WIN_RATE);
  });
});

describe("11 · public prices against our own", () => {
  it("lists four published price lists", () => {
    expect(PUBLISHED_PRICES).toHaveLength(4);
    expect(new Set(PUBLISHED_PRICES.map((p) => p.name)).size).toBe(4);
  });

  it("keeps us under every published price and still above cost", () => {
    // this is the whole case: room to move that the market cannot see
    for (const published of PUBLISHED_PRICES) {
      expect(OUR_PRICE.price).toBeLessThan(published.price);
    }
    expect(OUR_PRICE.cogs).toBeLessThan(OUR_PRICE.price);
    expect(OUR_PRICE.cogs).toBeGreaterThan(0);
  });
});

describe("12 · the forecast cone", () => {
  it("splits measured history from projection inside the plot", () => {
    expect(FORECAST_SPLIT).toBeGreaterThan(0);
    expect(FORECAST_SPLIT).toBeLessThan(300);
  });
});
