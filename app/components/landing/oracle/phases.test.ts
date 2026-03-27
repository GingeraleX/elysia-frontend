/**
 * phases.test.ts — the mockup's beat sheet.
 *
 * The sequencer asks one question over and over ("has the thread reached this
 * beat?") and the answer is a position in an array. That makes the order the
 * only thing that matters, and this file is where the order is checked: every
 * beat exists in the sheet, the sheet is ordered the way the thread reads, and
 * `atLeast` is monotone along it.
 */

import { describe, expect, it } from "bun:test";
import { atLeast, ORACLE_FLOW, type OraclePhase } from "./phases";

const ALL: OraclePhase[] = ["question", "trace", "evidence", "answer", "hold", "exit"];

describe("the beat sheet", () => {
  it("lists every beat exactly once, in reading order", () => {
    expect(ORACLE_FLOW).toEqual(ALL);
    expect(new Set(ORACLE_FLOW).size).toBe(ORACLE_FLOW.length);
  });
});

describe("atLeast", () => {
  it("is true for the beat the thread is on", () => {
    for (const phase of ALL) expect(atLeast(phase, phase)).toBe(true);
  });

  it("is true for every beat already passed and false for every beat ahead", () => {
    ALL.forEach((phase, reached) => {
      ALL.forEach((goal, wanted) => {
        expect(atLeast(phase, goal)).toBe(reached >= wanted);
      });
    });
  });

  it("keeps the evidence on screen while the answer types", () => {
    // the chart and the trace must not disappear when the reply starts
    expect(atLeast("answer", "evidence")).toBe(true);
    expect(atLeast("answer", "trace")).toBe(true);
  });

  it("reports the opening beat before anything has happened", () => {
    expect(atLeast("question", "question")).toBe(true);
    expect(atLeast("question", "trace")).toBe(false);
  });
});
