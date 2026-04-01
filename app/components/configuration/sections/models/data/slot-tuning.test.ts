/**
 * slot-tuning.test.ts — what a slot opens with, and when it follows a new model.
 *
 * The seeding rule is dull; the retune rule is not. When a tenant switches the
 * flash model, the temperature and context window should move to the new alias's
 * defaults — but only if the tenant had never moved them. A hand-set 0.9 or a
 * hand-set 64k has to survive, and "hand-set" is decided by comparing against the
 * *previous* alias's default, not against the new one.
 */

import { describe, expect, it } from "bun:test";
import type { ModelCatalogMaps } from "@/app/components/configuration/hooks/use-model-catalog";
import { aliasFor, retuneForModel, seedCtx, seedGpuMemGb, seedTemp, SLOTS } from "./slot-tuning";

const EMPTY: ModelCatalogMaps = { maxCtx: {}, defaultCtx: {}, defaultTemp: {}, kvPerKToken: {} };

const catalog = (overrides: Partial<ModelCatalogMaps>): ModelCatalogMaps => ({
  ...EMPTY,
  ...overrides,
});

describe("SLOTS", () => {
  it("describes the three local slots", () => {
    expect(Object.keys(SLOTS)).toEqual(["flash", "brain", "ocr"]);
  });

  it("names a distinct model key per slot", () => {
    const modelKeys = Object.values(SLOTS).map((slot) => slot.modelKey);
    expect(new Set(modelKeys).size).toBe(3);
    for (const key of modelKeys) expect(key.startsWith("LOCAL_")).toBe(true);
  });

  it("gives the brain a bigger fallback ceiling than the other two", () => {
    // The brain is the one slot expected to hold a 128k window.
    expect(SLOTS.brain.fallbackCtx).toBeGreaterThan(SLOTS.flash.fallbackCtx);
    expect(SLOTS.brain.fallbackCtx).toBe(131072);
    expect(SLOTS.flash.fallbackCtx).toBe(SLOTS.ocr.fallbackCtx);
  });
});

describe("aliasFor", () => {
  it("reads the slot's model key", () => {
    expect(aliasFor("flash", { LOCAL_BASE_MODEL: "gemini-vl-8b" })).toBe("gemini-vl-8b");
  });

  it("uses the slot's default for an empty or missing alias", () => {
    expect(aliasFor("flash", {})).toBe("gemini-1.5-flash");
    expect(aliasFor("brain", { LOCAL_COMPLEX_MODEL: "" })).toBe("gemini-2.5-pro");
    expect(aliasFor("ocr", { LOCAL_OCR_MODEL: null })).toBe("gemini-1.5-pro-vision");
  });
});

describe("seedCtx", () => {
  it("prefers the tenant's override", () => {
    expect(seedCtx("flash", { LOCAL_FLASH_CTX: 65536 }, EMPTY)).toBe(65536);
  });

  it("treats zero as unset and asks the alias", () => {
    expect(
      seedCtx("flash", { LOCAL_FLASH_CTX: 0, LOCAL_BASE_MODEL: "gemini-2.5-pro" }, EMPTY),
    ).toBe(131072);
  });

  it("falls back to the slot's default alias when no model is chosen", () => {
    expect(seedCtx("brain", {}, EMPTY)).toBe(131072);
    expect(seedCtx("flash", {}, EMPTY)).toBe(32768);
  });

  it("prefers the backend catalog over the static table", () => {
    const maps = catalog({ defaultCtx: { "gemini-1.5-flash": 8192 } });
    expect(seedCtx("flash", {}, maps)).toBe(8192);
  });
});

describe("seedTemp", () => {
  it("prefers the tenant's override", () => {
    expect(seedTemp("flash", { LOCAL_FLASH_TEMPERATURE: 1.1 }, EMPTY)).toBe(1.1);
  });

  it("keeps an override of zero", () => {
    // 0.0 is deterministic sampling, not "unset" — unlike a zero context window.
    expect(seedTemp("flash", { LOCAL_FLASH_TEMPERATURE: 0 }, EMPTY)).toBe(0);
  });

  it("falls back to the alias default, then to 0.7", () => {
    expect(seedTemp("ocr", { LOCAL_OCR_MODEL: "gemini-ocr-2" }, EMPTY)).toBe(0);
    expect(seedTemp("flash", { LOCAL_BASE_MODEL: "unknown-model" }, EMPTY)).toBe(0.7);
  });
});

describe("seedGpuMemGb", () => {
  it("reads the stored total", () => {
    expect(seedGpuMemGb({ LOCAL_GPU_MEM_GB: 24 })).toBe(24);
  });

  it("defaults to 16 for a missing or nonsensical value", () => {
    expect(seedGpuMemGb({})).toBe(16);
    expect(seedGpuMemGb({ LOCAL_GPU_MEM_GB: 0 })).toBe(16);
    expect(seedGpuMemGb({ LOCAL_GPU_MEM_GB: "24" })).toBe(16);
  });
});

describe("retuneForModel", () => {
  const prev = "gemini-1.5-flash"; // default ctx 32768, temp 0.7
  const next = "gemini-2.5-pro"; // default ctx 131072, temp 0.7

  it("moves an untouched context window to the new alias's default", () => {
    const tuned = retuneForModel("flash", prev, next, { ctx: 32768, temp: 0.7 }, EMPTY);
    expect(tuned.ctx).toBe(131072);
  });

  it("moves an untouched temperature to the new alias's default", () => {
    const maps = catalog({ defaultTemp: { [next]: 1.0 } });
    const tuned = retuneForModel("flash", prev, next, { ctx: 32768, temp: 0.7 }, maps);
    expect(tuned.temp).toBe(1.0);
  });

  it("keeps a context window the tenant changed", () => {
    const tuned = retuneForModel("flash", prev, next, { ctx: 65536, temp: 0.7 }, EMPTY);
    expect(tuned.ctx).toBe(65536);
  });

  it("keeps a temperature the tenant changed", () => {
    const tuned = retuneForModel("flash", prev, next, { ctx: 32768, temp: 1.2 }, EMPTY);
    expect(tuned.temp).toBe(1.2);
  });

  it("treats a temperature one slider step off the default as untouched", () => {
    // The slider moves in 0.05, so 0.705 is the same setting as 0.70.
    const tuned = retuneForModel("flash", prev, next, { ctx: 32768, temp: 0.705 }, EMPTY);
    expect(tuned.temp).toBe(0.7);
  });

  it("does not confuse a deliberate change with that tolerance", () => {
    // 1.0 against a 0.7 default is a different setting, not slider noise.
    const tuned = retuneForModel("flash", prev, next, { ctx: 32768, temp: 1.0 }, EMPTY);
    expect(tuned.temp).toBe(1.0);
  });

  it("uses the slot's own ceiling when the previous alias resolves to zero", () => {
    // A catalog row of 0 is not a real window, so the brain's 128k fallback wins —
    // which is what makes a current 128k count as "untouched" rather than custom.
    const maps = catalog({ defaultCtx: { [prev]: 0 } });
    const next = "gemini-ocr-2"; // default ctx 8192, and no catalog row
    expect(retuneForModel("brain", prev, next, { ctx: 131072, temp: 0.7 }, maps).ctx).toBe(8192);
    expect(retuneForModel("brain", prev, next, { ctx: 65536, temp: 0.7 }, maps).ctx).toBe(65536);
  });

  it("keeps the OCR default temperature when the previous alias is unknown", () => {
    // defaultTempFor is total, so an unknown alias resolves to 0.7 rather than to
    // the OCR slot's 1.0 — an existing quirk, pinned here so a change is visible.
    const tuned = retuneForModel(
      "ocr",
      "unknown-model",
      "gemini-ocr-2",
      { ctx: 32768, temp: 0.7 },
      EMPTY,
    );
    expect(tuned.temp).toBe(0);
  });
});
