/**
 * The twelve seats the hero mockup can be asked from.
 *
 * Each case is one answer somebody in a company cannot get today: a CEO's
 * cost-to-serve, HR's training-data question, the support lead's most expensive
 * defect. The bank is deliberately fixed — twelve copy blocks live in the
 * locale files, one visualisation per case — so the count, the order and the
 * scope of every case are one table, and adding a thirteenth case is a
 * compile-time question rather than a silent half-rendered card.
 */

export const ORACLE_COUNT = 12;

/** Which side of the wall each case's data lives on. Drives the scope marker's
    icon and colour; the wording itself is translated (oracle{N}Scope). */
export type OracleScope = "private" | "public" | "hybrid";

export const ORACLE_SCOPES: OracleScope[] = [
  "private", // 01 CEO       — CRM × ERP × tickets
  "private", // 02 Sales     — product telemetry × support
  "private", // 03 CFO       — finance actuals
  "private", // 04 COO       — operations
  "private", // 05 Product   — ERP × returns
  "private", // 06 RevOps    — CRM deals
  "private", // 07 CEO       — finance
  "private", // 08 Product   — catalogue
  "private", // 09 HR        — the most sensitive documents there are
  "private", // 10 Support   — ticket queue × logs
  "hybrid", // 11 Marketing — public price lists × private COGS
  "private", // 12 PM        — pricing history
];

/** Cases whose answer CANNOT be verified from data yet, so the only evidence
    available is a human vote — which is what raises the eval score. */
export const ORACLE_UNVERIFIED = new Set([11]);

/**
 * Rotation is random, and never repeats the case just shown: a shuffle that can
 * land back on itself reads as a stutter, and with twelve cases the reader
 * should meet a different seat every time they look up.
 */
export function nextOracleIdx(from: number): number {
  if (ORACLE_COUNT < 2) return from;
  return (from + 1 + Math.floor(Math.random() * (ORACLE_COUNT - 1))) % ORACLE_COUNT;
}
