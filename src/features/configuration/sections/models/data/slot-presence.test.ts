/**
 * slot-presence.test.ts — which slots a stack mode starts.
 *
 * The status card shows a slot as "not applicable" when the mode does not run it
 * at all. That distinction matters: "not ready" on a slot the mode never starts
 * reads as a broken deployment. The rule was a nested boolean inside the row map;
 * this is the whole matrix, one row per mode.
 */

import { describe, expect, it } from "bun:test";
import type { StackMode } from "@/lib/api/mode-toggle";
import { slotNotApplicable, type SlotRow } from "./slot-presence";

const SLOTS: SlotRow[] = ["router", "flash", "brain", "ocr"];

/** The slots each mode does NOT start — empty means the mode starts all four. */
const NOT_STARTED: Record<StackMode, SlotRow[]> = {
  conversation: ["ocr"],
  ingestion: ["brain"],
  "ingestion-full": [],
  "ocr-solo": ["flash", "brain"],
  big_brain: ["flash", "ocr"],
  flash: ["brain", "ocr"],
};

describe("slotNotApplicable", () => {
  for (const [mode, missing] of Object.entries(NOT_STARTED) as [StackMode, SlotRow[]][]) {
    it(`reports exactly the slots ${mode} does not start`, () => {
      const reported = SLOTS.filter((slot) => slotNotApplicable(slot, mode));
      expect(reported.sort()).toEqual([...missing].sort());
    });
  }

  it("never marks the router as inapplicable — it fronts every mode", () => {
    for (const mode of Object.keys(NOT_STARTED) as StackMode[]) {
      expect(slotNotApplicable("router", mode)).toBe(false);
    }
  });

  it("starts every slot in ingestion-full", () => {
    expect(SLOTS.filter((slot) => slotNotApplicable(slot, "ingestion-full"))).toEqual([]);
  });

  it("never runs the brain without a conversation to serve", () => {
    // Ingestion, OCR-only and flash-only are all one-slot pipelines.
    for (const mode of ["ingestion", "ocr-solo", "flash"] as StackMode[]) {
      expect(slotNotApplicable("brain", mode)).toBe(true);
    }
  });

  it("folds OCR into the brain in big-brain mode", () => {
    expect(slotNotApplicable("ocr", "big_brain")).toBe(true);
    expect(slotNotApplicable("brain", "big_brain")).toBe(false);
  });
});
