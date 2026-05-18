import { describe, expect, it } from "bun:test";
import {
  MAX_DISPLACEMENT,
  MAX_DISTORTION,
  canSendQuery,
  nextDisplacement,
  nextDistortion,
} from "./chat-page-rules";

/**
 * Characterization for the chat-page composer rules.
 *
 * Both branches of the send-guard and both blob-strength clamps
 * used to be inline arrow functions in a 509-line view; extracting
 * them here makes "empty message cannot be sent" and "a big wheel
 * delta saturates at the ceiling" assertions rather than visual
 * checks.
 */

describe("canSendQuery", () => {
  it("accepts a non-empty query with no in-flight turn", () => {
    expect(canSendQuery("hello", "")).toBe(true);
  });

  it("rejects an empty query", () => {
    expect(canSendQuery("", "")).toBe(false);
  });

  it("rejects a whitespace-only query, matching what the composer trims before send", () => {
    expect(canSendQuery("   \n\t", "")).toBe(false);
  });

  it("rejects a non-empty query while a turn is streaming", () => {
    expect(canSendQuery("hello", "thinking…")).toBe(false);
  });

  it("rejects both a whitespace query AND an in-flight turn", () => {
    expect(canSendQuery("  ", "running")).toBe(false);
  });
});

describe("nextDisplacement / nextDistortion", () => {
  it("increments by the delta when there is room under the ceiling", () => {
    expect(nextDisplacement(0.04, 0.01)).toBeCloseTo(0.05);
    expect(nextDistortion(0.1, 0.05)).toBeCloseTo(0.15);
  });

  it("clamps at 0.1 for displacement", () => {
    expect(nextDisplacement(0.09, 0.05)).toBe(MAX_DISPLACEMENT);
  });

  it("clamps at 0.3 for distortion", () => {
    expect(nextDistortion(0.28, 0.1)).toBe(MAX_DISTORTION);
  });

  it("accepts a negative delta (a wheel scroll in the opposite direction)", () => {
    expect(nextDisplacement(0.05, -0.01)).toBeCloseTo(0.04);
    // A negative delta below the ceiling still clamps to the ceiling
    // only from ABOVE, so a subtractive step never grows the value.
    expect(nextDisplacement(0.1, -0.01)).toBeCloseTo(0.09);
  });

  it("leaves an already-saturated value at the ceiling", () => {
    expect(nextDisplacement(MAX_DISPLACEMENT, 0.01)).toBe(MAX_DISPLACEMENT);
    expect(nextDistortion(MAX_DISTORTION, 0.01)).toBe(MAX_DISTORTION);
  });
});
