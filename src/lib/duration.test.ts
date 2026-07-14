/**
 * duration.test.ts — time as the reader sees it.
 *
 * The backend counts milliseconds and the tenant's budgets are stored in
 * milliseconds, but a reader thinks in seconds: `300000` next to a search limit
 * is a number to decode, and the field that stored `10` while the walk read ten
 * milliseconds is exactly how that decoding went wrong before.
 *
 * The conversion lives at the boundary — the form field and the duration label
 * — so nothing below it changes unit. These cases pin the three crossings:
 * into the field, out of the field, and onto the screen.
 */
import { describe, expect, it } from "bun:test";
import { formatDuration, msToSeconds, secondsToMs } from "./duration";

describe("the number a time field shows", () => {
  it("reads a stored budget as seconds", () => {
    expect(msToSeconds(120_000)).toBe(120);
    expect(msToSeconds(1_800_000)).toBe(1800);
    expect(msToSeconds(0)).toBe(0);
  });

  it("keeps a budget that is not a whole number of seconds", () => {
    // Rounding here would silently rewrite the tenant's saved value the moment
    // the form was opened and saved again.
    expect(msToSeconds(1_240)).toBe(1.24);
  });
});

describe("the number a time field writes", () => {
  it("stores what the reader typed as milliseconds", () => {
    expect(secondsToMs(120)).toBe(120_000);
    expect(secondsToMs(1)).toBe(1_000);
    expect(secondsToMs(0)).toBe(0);
  });

  it("lands on a whole millisecond, not on a float's tail", () => {
    // 1.24 * 1000 is 1240.0000000000002 in binary floating point, and the
    // backend's schema takes a number: the tail would be stored as the budget.
    expect(secondsToMs(1.24)).toBe(1_240);
    expect(secondsToMs(0.001)).toBe(1);
  });

  it("returns the value it was given, through both crossings", () => {
    for (const ms of [0, 1, 240, 1_240, 45_000, 300_000, 1_800_000]) {
      expect(secondsToMs(msToSeconds(ms))).toBe(ms);
    }
  });
});

describe("a duration on the screen", () => {
  it("reads as seconds, with the unit beside the number", () => {
    expect(formatDuration(1_240)).toBe("1.24 s");
    expect(formatDuration(120_000)).toBe("120 s");
    expect(formatDuration(1_800_000)).toBe("1800 s");
  });

  it("keeps a step that took a fraction of a second readable", () => {
    expect(formatDuration(120)).toBe("0.12 s");
    expect(formatDuration(340)).toBe("0.34 s");
    expect(formatDuration(900)).toBe("0.9 s");
  });

  it("does not round a fast step away to nothing", () => {
    // The waterfall is the operator's answer to "which part was slow": a 5 ms
    // step printed as `0 s` reads as a step that did not run.
    expect(formatDuration(5)).toBe("0.005 s");
    expect(formatDuration(0)).toBe("0 s");
  });

  it("never prints the unit the reader is not meant to decode", () => {
    for (const ms of [0, 5, 120, 1_240, 120_000]) {
      expect(formatDuration(ms)).not.toContain("ms");
    }
  });
});
