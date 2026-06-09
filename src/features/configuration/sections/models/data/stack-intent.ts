/**
 * The two rules the models panel applies to the running stack.
 *
 * `applyOverrides` is the payload behind "Apply to stack" and the ▶ force-start.
 * It was written out twice, by hand, in two different handlers — the kind of
 * duplication that quietly becomes two answers, where one button sends the
 * tuning the other one does not.
 *
 * `remediationIntent` is what the memory bar's "Apply" on a suggestion does. It
 * lived as a chain of `if (r.slot === …)` arms inside a handler, so the slot →
 * settings-key table (the one that decides which alias a slot owns) could only
 * be exercised by mounting the whole settings page.
 *
 * The remediation input is the WIRE shape — `action` and `slot` as strings —
 * not the contract's unions, because the planner is allowed to grow and this
 * panel must then refuse rather than guess. The `Remediation` the contract
 * declares is structurally assignable here, so the call site needs no cast.
 */
import { isSlotKey, type SlotKey } from "@enviria/contracts";
import type { ModelOverrides } from "@/lib/api/mode-toggle";

/** The per-slot temperature and context values the editor holds. */
export interface SlotTuning {
  flashTemp: number;
  brainTemp: number;
  ocrTemp: number;
  flashCtx: number;
  brainCtx: number;
  ocrCtx: number;
}

/** The three aliases the stack runs, as the tenant settings carry them. */
export interface StackAliasSettings {
  LOCAL_BASE_MODEL?: string | null;
  LOCAL_COMPLEX_MODEL?: string | null;
  LOCAL_OCR_MODEL?: string | null;
}

/**
 * The apply payload: three aliases plus every tuning value.
 *
 * An alias that is empty, null or missing becomes `undefined`, which the JSON
 * body then drops — the backend reads a present empty string as a selection, so
 * sending one would ask it to load a model called "". The numbers go through
 * untouched: a temperature of 0 is a decision, not an absence.
 */
export function applyOverrides(
  settings: StackAliasSettings | undefined,
  tuning: SlotTuning,
): ModelOverrides {
  return {
    base_model: settings?.LOCAL_BASE_MODEL || undefined,
    complex_model: settings?.LOCAL_COMPLEX_MODEL || undefined,
    ocr_model: settings?.LOCAL_OCR_MODEL || undefined,
    flash_temperature: tuning.flashTemp,
    brain_temperature: tuning.brainTemp,
    ocr_temperature: tuning.ocrTemp,
    flash_ctx: tuning.flashCtx,
    brain_ctx: tuning.brainCtx,
    ocr_ctx: tuning.ocrCtx,
  };
}

/** Which settings key holds a slot's alias. */
export type LocalAliasSettingKey = "LOCAL_BASE_MODEL" | "LOCAL_COMPLEX_MODEL" | "LOCAL_OCR_MODEL";

const SLOT_ALIAS_SETTINGS: Record<SlotKey, LocalAliasSettingKey> = {
  flash: "LOCAL_BASE_MODEL",
  brain: "LOCAL_COMPLEX_MODEL",
  ocr: "LOCAL_OCR_MODEL",
};

/** A remediation as the planner sends it, before this panel decides anything. */
export interface RemediationRequest {
  action: string;
  slot: string;
  newCtx?: number;
}

/**
 * What one suggestion changes: a slot's context window, or a slot's alias.
 * `null` means the panel changes nothing and marks nothing pending.
 */
export type RemediationIntent =
  | { kind: "ctx"; slot: SlotKey; ctx: number }
  | { kind: "unload"; slot: SlotKey; settingsKey: LocalAliasSettingKey }
  | null;

export function remediationIntent(remediation: RemediationRequest): RemediationIntent {
  const { action, slot, newCtx } = remediation;
  if (!isSlotKey(slot)) return null;

  if (action === "reduce_ctx") {
    // 0, NaN and an absent newCtx all mean "nothing usable to apply" — the
    // same falsy test the handler used, kept because writing a 0-length
    // context window would be worse than doing nothing.
    return newCtx ? { kind: "ctx", slot, ctx: newCtx } : null;
  }

  if (action === "unload_slot") {
    return { kind: "unload", slot, settingsKey: SLOT_ALIAS_SETTINGS[slot] };
  }

  return null;
}
