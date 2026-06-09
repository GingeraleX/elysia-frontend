/**
 * typed.test.ts — the typewriter's cut across styled segments.
 *
 * The answer is three styled parts (lead, accented highlight, tail) written by
 * one character counter. The only thing that makes that readable is an exact
 * invariant: at every count, the three pieces concatenate to the prefix of the
 * finished sentence. Off by one and the caret hops a style boundary — which is
 * precisely the defect the component's design exists to avoid.
 */

import { describe, expect, it } from "bun:test";
import { at } from "@/lib/narrow";
import { ANSWER_CPS, QUESTION_CPS, typedSegments } from "./typed";

const PARTS = ["Il margine è ", "negativo di 2,1k€", " su Nordwind."];

describe("typedSegments", () => {
  it("is a prefix of the finished sentence at every character count", () => {
    const full = PARTS.join("");
    for (let count = 0; count <= full.length + 3; count += 1) {
      expect(typedSegments(count, PARTS).join("")).toBe(full.slice(0, count));
    }
  });

  it("cuts each part only at its own length", () => {
    // a part is whole exactly when the count reaches the end of it
    let total = 0;
    PARTS.forEach((part, i) => {
      total += part.length;
      expect(typedSegments(total, PARTS)[i]).toBe(part);
    });
  });

  it("holds a part empty until the previous ones are finished", () => {
    const [lead, highlight] = typedSegments(at(PARTS).length, PARTS);
    expect(lead).toBe(at(PARTS));
    expect(highlight).toBe("");
  });

  it("returns one piece per part, so the markup can zip them", () => {
    for (const count of [0, 5, 20, 1000]) {
      expect(typedSegments(count, PARTS)).toHaveLength(PARTS.length);
    }
  });

  it("handles a single unstyled part", () => {
    expect(typedSegments(3, ["abcdef"])).toEqual(["abc"]);
  });
});

describe("the reading pace", () => {
  it("lets the question arrive faster than the answer", () => {
    // the question is scanned, the reply is read while it lands
    expect(QUESTION_CPS).toBeGreaterThan(ANSWER_CPS);
  });
});
