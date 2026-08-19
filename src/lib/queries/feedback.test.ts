/**
 * feedback.test.ts — the admin evaluation summary decoder.
 *
 * The route answers snake_case roll-ups (`total_feedback`, `feedback_by_value`,
 * `feedback_by_date`); the chart reads camelCase. The decoder bridges them and
 * sorts the days, so an out-of-order map still draws left-to-right. A missing or
 * mistyped field reads as zero rather than NaN in the chart.
 */
import { describe, expect, it } from "bun:test";
import { asFeedbackSummary } from "./feedback";

describe("asFeedbackSummary", () => {
  it("is all zeroes for an empty or non-record payload", () => {
    const empty = { total: 0, byValue: { positive: 0, negative: 0, superpositive: 0 }, byDate: [] };
    expect(asFeedbackSummary({})).toEqual(empty);
    expect(asFeedbackSummary(null)).toEqual(empty);
    expect(asFeedbackSummary("x")).toEqual(empty);
  });

  it("maps the roll-ups and sorts the days ascending", () => {
    const summary = asFeedbackSummary({
      total_feedback: 6,
      feedback_by_value: { positive: 3, negative: 1, superpositive: 2 },
      feedback_by_date: {
        "2026-11-02": { mean: 1, count: 2, positive: 1, negative: 0, superpositive: 1 },
        "2026-11-01": { mean: 0.5, count: 4, positive: 2, negative: 1, superpositive: 1 },
      },
    });
    expect(summary.total).toBe(6);
    expect(summary.byValue).toEqual({ positive: 3, negative: 1, superpositive: 2 });
    expect(summary.byDate.map((d) => d.day)).toEqual(["2026-11-01", "2026-11-02"]);
    expect(summary.byDate[0]).toEqual({
      day: "2026-11-01",
      mean: 0.5,
      count: 4,
      positive: 2,
      negative: 1,
      superpositive: 1,
    });
  });

  it("reads a mistyped count as zero, not NaN", () => {
    const summary = asFeedbackSummary({
      total_feedback: "six",
      feedback_by_value: { positive: "3" },
      feedback_by_date: { "2026-11-01": { count: "4" } },
    });
    expect(summary.total).toBe(0);
    expect(summary.byValue.positive).toBe(0);
    expect(summary.byDate[0]?.count).toBe(0);
  });
});
