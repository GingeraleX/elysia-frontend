/**
 * slider-value.test.ts — typing an exact value into a range's readout.
 *
 * The readout is an `<input type="number">`, so the browser will happily hand
 * back "", "12px", "-999" or five hundred. The rule for what the theme ends up
 * with is `commitSliderValue`, and the cases below are the ones a tenant hits:
 * clamp past either end, refuse garbage, keep the value on cancel-by-blur.
 */

import { describe, expect, it } from "bun:test";
import { commitSliderValue } from "./slider-value";

describe("commitSliderValue", () => {
  it("keeps a value inside the range", () => {
    expect(commitSliderValue("14", 12, 20)).toBe(14);
  });

  it("clamps above the maximum", () => {
    expect(commitSliderValue("500", 12, 20)).toBe(20);
  });

  it("clamps below the minimum", () => {
    expect(commitSliderValue("-5", 0, 16)).toBe(0);
  });

  it("returns the bounds themselves unchanged", () => {
    expect(commitSliderValue("12", 12, 20)).toBe(12);
    expect(commitSliderValue("20", 12, 20)).toBe(20);
  });

  it("refuses text instead of writing NaN into the theme", () => {
    expect(commitSliderValue("abc", 12, 20)).toBeNull();
  });

  it("refuses an empty field", () => {
    // Blurring an emptied field must leave the previous value in place.
    expect(commitSliderValue("", 12, 20)).toBeNull();
    expect(commitSliderValue("   ", 12, 20)).toBeNull();
  });

  it("ignores trailing units", () => {
    expect(commitSliderValue("12px", 0, 16)).toBe(12);
  });

  it("tolerates surrounding whitespace", () => {
    expect(commitSliderValue("  14  ", 12, 20)).toBe(14);
  });

  it("keeps a fraction rather than snapping to the slider's step", () => {
    // The heading-scale slider steps by 0.05; a typed 1.234 is a legitimate
    // custom ratio and the component, not this function, owns rounding.
    expect(commitSliderValue("1.234", 1.1, 1.5)).toBe(1.234);
  });

  it("reads leading digits of a number-like string", () => {
    // `parseFloat` semantics: "14.9.3" is 14.9, not a rejection.
    expect(commitSliderValue("14.9.3", 12, 20)).toBe(14.9);
  });

  it("clamps an explicit infinity to the nearest bound", () => {
    expect(commitSliderValue("Infinity", 12, 20)).toBe(20);
    expect(commitSliderValue("-Infinity", 12, 20)).toBe(12);
  });
});
