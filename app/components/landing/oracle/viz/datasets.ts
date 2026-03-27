/**
 * The mock evidence the oracle's displays draw.
 *
 * A landing page cannot ask a database for a demo answer, so the numbers each
 * visualisation shows live here, one block per case, rather than inside the JSX
 * that draws them. Two consequences are deliberate:
 *
 * - the scales are derived (`max` is computed from the rows, not restated), so a
 *   changed row cannot leave a chart silently clipped against a stale ceiling;
 * - the shapes are testable, which is what `datasets.test.ts` does — twelve
 *   cases, one display each, and every number a finite, meaningful value.
 *
 * Cases 07–10 take their rows from the locale files instead (see copy.ts): a
 * pivot table, a catalogue, a citation and a ticket queue all read as content.
 */

/** 01 · Net contribution €/mo, in thousands. Nordwind is the only negative. */
export type MarginRow = { name: string; v: number; from: number; to: number };

export const MARGIN_ROWS: MarginRow[] = [
  { name: "Meridian", v: 8.4, from: 1, to: 1 },
  { name: "Kestrel", v: 6.1, from: 2, to: 4 },
  { name: "Nordwind", v: -2.1, from: 3, to: 31 },
  { name: "Aventine", v: 4.9, from: 4, to: 6 },
  { name: "Solstice", v: 3.7, from: 5, to: 9 },
];

/**
 * 02 · Three accounts decaying on the same curve, toward the same cliff.
 * The curves are SVG paths in the 300×82 viewBox; the terminals mark where each
 * one lands, and the risk chips are the scores the case claims.
 */
export const CHURN_CURVES: string[] = [
  "M0,12 C42,14 74,20 110,32 C146,44 180,58 214,68",
  "M0,20 C46,21 78,28 114,40 C150,52 182,62 214,72",
  "M0,7 C36,11 66,22 102,36 C140,50 176,60 214,64",
];

export const CHURN_TERMINALS: number[] = [68, 72, 64];
export const CHURN_RISK: number[] = [94, 88, 81];

/** 04 · Candidates for the fix: x = effort (0 left → 1 right), y = impact. */
export type LeverageDot = { x: number; y: number; winner: boolean };

export const LEVERAGE_DOTS: LeverageDot[] = [
  { x: 0.2, y: 0.86, winner: true },
  { x: 0.62, y: 0.62, winner: false },
  { x: 0.78, y: 0.34, winner: false },
  { x: 0.36, y: 0.24, winner: false },
];

/** 05 · Both series are percentages, so they share one scale. */
export type MarginGrowthRow = { name: string; margin: number; growth: number };

export const LINE_MARGIN_ROWS: MarginGrowthRow[] = [
  { name: "Atlas", margin: 34, growth: 6 },
  { name: "Vireo", margin: 29, growth: 11 },
  { name: "Onyx", margin: 12, growth: -3 },
  { name: "Halden", margin: 41, growth: 4 },
  { name: "Pyxis", margin: -6, growth: -14 },
  { name: "Corvid", margin: 22, growth: 2 },
];

/** 06 · Deals per 10% price band, and the win rate inside each band. */
export const PRICE_HISTOGRAM_COUNTS: number[] = [7, 13, 22, 37, 52, 61, 48, 31, 17, 9];
export const PRICE_HISTOGRAM_WIN_RATE: number[] = [93, 89, 85, 80, 75, 71, 67, 62, 57, 49];

/** 11 · Published list prices for the same specification, €/unit, against ours. */
export type PriceList = { name: string; price: number };

export const PUBLISHED_PRICES: PriceList[] = [
  { name: "Aster", price: 1480 },
  { name: "Boreal", price: 1520 },
  { name: "Cobalt", price: 1390 },
  { name: "Dune", price: 1610 },
];

export const OUR_PRICE = { price: 1150, cogs: 940 };

/** 12 · Where the measured history runs out, in viewBox units. */
export const FORECAST_SPLIT = 188;
