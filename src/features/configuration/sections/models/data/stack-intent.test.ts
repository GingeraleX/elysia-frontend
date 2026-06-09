/**
 * stack-intent.test.ts — what "Apply" sends, and what a remediation asks for.
 *
 * Both rules were unreachable before this module: the apply payload was written
 * out twice inside two handlers of models-section.tsx (plus a third, narrower
 * shape for the env-var handoff), and the remediation dispatch was a chain of
 * `if (r.slot === …)` arms in a handler a unit test cannot invoke without
 * mounting the settings page.
 *
 * The interesting cases are the empty ones. A cleared alias is `""` in the
 * settings and must leave the payload without that key at all, because the
 * backend treats a present empty string as a model selection; and a `reduce_ctx`
 * remediation with no usable `newCtx` must produce NO intent — today the panel
 * marks nothing pending and changes nothing, which is easy to "improve" into a
 * silent context of 0 and hard to notice afterwards.
 *
 * The remediation input is typed as the wire gives it (strings), not as the
 * contract's union, so an action or slot the planner grows is a value this
 * panel has to refuse rather than a compile error somewhere else.
 */

import { describe, expect, it } from "bun:test";
import { applyOverrides, remediationIntent, type SlotTuning } from "./stack-intent";

const tuning: SlotTuning = {
  flashTemp: 0.3,
  brainTemp: 0.7,
  ocrTemp: 0.1,
  flashCtx: 32_768,
  brainCtx: 131_072,
  ocrCtx: 8192,
};

const aliases = {
  LOCAL_BASE_MODEL: "qwen3-8b",
  LOCAL_COMPLEX_MODEL: "qwen3-32b",
  LOCAL_OCR_MODEL: "qwen3-vl",
};

describe("applyOverrides — the payload the Apply button sends", () => {
  it("carries all three aliases and all six tuning values", () => {
    expect(applyOverrides(aliases, tuning)).toEqual({
      base_model: "qwen3-8b",
      complex_model: "qwen3-32b",
      ocr_model: "qwen3-vl",
      flash_temperature: 0.3,
      brain_temperature: 0.7,
      ocr_temperature: 0.1,
      flash_ctx: 32_768,
      brain_ctx: 131_072,
      ocr_ctx: 8192,
    });
  });

  it("leaves an empty, null or missing alias out of the JSON body entirely", () => {
    const payload = applyOverrides(
      { LOCAL_BASE_MODEL: "", LOCAL_COMPLEX_MODEL: null, LOCAL_OCR_MODEL: undefined },
      tuning,
    );
    expect(payload.base_model).toBeUndefined();
    expect(payload.complex_model).toBeUndefined();
    expect(payload.ocr_model).toBeUndefined();
    // What the backend actually sees is the serialised body: an absent value
    // must not arrive as `"base_model":""` and must not arrive at all.
    const body = JSON.parse(JSON.stringify(payload)) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(
      [
        "brain_ctx",
        "brain_temperature",
        "flash_ctx",
        "flash_temperature",
        "ocr_ctx",
        "ocr_temperature",
      ].sort(),
    );
  });

  it("still sends the tuning when there is no config at all", () => {
    const payload = applyOverrides(undefined, tuning);
    expect(payload.base_model).toBeUndefined();
    expect(payload.flash_ctx).toBe(32_768);
    expect(payload.brain_temperature).toBe(0.7);
  });

  it("keeps a zero temperature and a zero context as real values", () => {
    // The tuning numbers go through untouched: 0 is a legitimate temperature
    // and must not be treated like an absent alias.
    const cold: SlotTuning = { ...tuning, flashTemp: 0, ocrCtx: 0 };
    const payload = applyOverrides({ LOCAL_BASE_MODEL: "a" }, cold);
    expect(payload.flash_temperature).toBe(0);
    expect(payload.ocr_ctx).toBe(0);
  });
});

describe("remediationIntent — what one suggestion changes", () => {
  it("names the slot and the new context for reduce_ctx", () => {
    expect(remediationIntent({ action: "reduce_ctx", slot: "brain", newCtx: 65_536 })).toEqual({
      kind: "ctx",
      slot: "brain",
      ctx: 65_536,
    });
  });

  it("produces no intent when reduce_ctx carries no usable number", () => {
    // Pinned: 0 and undefined both mean "nothing to apply". No intent, so the
    // panel marks nothing pending and unloads nothing — it does not fall
    // through to the other arm and it does not write a 0 context window.
    for (const newCtx of [0, undefined, NaN]) {
      expect(remediationIntent({ action: "reduce_ctx", slot: "brain", newCtx })).toBeNull();
    }
  });

  it("maps each slot to the settings key its alias lives under", () => {
    expect(remediationIntent({ action: "unload_slot", slot: "flash" })).toEqual({
      kind: "unload",
      slot: "flash",
      settingsKey: "LOCAL_BASE_MODEL",
    });
    expect(remediationIntent({ action: "unload_slot", slot: "brain" })).toEqual({
      kind: "unload",
      slot: "brain",
      settingsKey: "LOCAL_COMPLEX_MODEL",
    });
    expect(remediationIntent({ action: "unload_slot", slot: "ocr" })).toEqual({
      kind: "unload",
      slot: "ocr",
      settingsKey: "LOCAL_OCR_MODEL",
    });
  });

  it("drops the alias only, never the tuning, when a slot is unloaded", () => {
    const intent = remediationIntent({ action: "unload_slot", slot: "ocr" });
    expect(intent?.kind).toBe("unload");
    expect(intent && "ctx" in intent).toBe(false);
  });

  it("produces no intent for an action or a slot it does not know", () => {
    // The wire tolerance case: a planner that grows a third action, or names a
    // slot this panel cannot address, gets no guess from here.
    expect(remediationIntent({ action: "restart_slot", slot: "brain", newCtx: 4096 })).toBeNull();
    expect(remediationIntent({ action: "unload_slot", slot: "embedder" })).toBeNull();
  });
});
