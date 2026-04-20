/**
 * Which slots a stack mode actually starts.
 *
 * Every stack mode runs a different subset of the four processes, and the status
 * card shows the missing ones as "not applicable" rather than as "not ready".
 * The rule was eighteen lines of boolean expression inside the row map, which
 * made it impossible to answer "does big-brain run OCR?" without reading it.
 *
 * The table below is the same rule, one row per slot. `ingestion-full` is absent
 * on purpose: it starts all four, so nothing is ever inapplicable.
 */

import type { StackMode } from "@/lib/api/mode-toggle";

/** The four processes the status card reports on. */
export type SlotRow = "router" | "flash" | "brain" | "ocr";

/** The modes in which each slot is not started at all. */
const NOT_STARTED: Record<SlotRow, readonly StackMode[]> = {
  router: [],
  flash: ["big_brain", "ocr-solo"],
  brain: ["ingestion", "ocr-solo", "flash"],
  // In big-brain the brain slot absorbs every OCR alias, so there is no :8083.
  ocr: ["conversation", "flash", "big_brain"],
};

/** True when the mode does not start this slot, so "not ready" would be a lie. */
export function slotNotApplicable(slot: SlotRow, stackMode: StackMode): boolean {
  return NOT_STARTED[slot].includes(stackMode);
}
