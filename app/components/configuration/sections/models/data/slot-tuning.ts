/**
 * What a slot's temperature and context window should be, and when to re-derive
 * them.
 *
 * The editor seeds three slots (flash, brain, OCR) from the tenant's settings or
 * the alias defaults, and re-seeds them when the tenant picks a different model.
 * That second rule is the subtle one: a value the tenant moved by hand must
 * survive a model change, while a value that is still sitting on the old alias's
 * default should move to the new alias's default.
 *
 * It was written three times inline — once per slot — with the slot's fallbacks
 * spelled out each time. It is one function here, with the fallbacks in a table.
 */

import type { ModelCatalogMaps } from "@/app/components/configuration/hooks/use-model-catalog";
import { defaultCtxFor, defaultTempFor } from "./catalog";

export type SlotId = "flash" | "brain" | "ocr";

/**
 * The three slots, their settings keys, and what to assume when the settings and
 * the alias's own row are both missing.
 */
export const SLOTS = {
  flash: {
    modelKey: "LOCAL_BASE_MODEL",
    ctxKey: "LOCAL_FLASH_CTX",
    tempKey: "LOCAL_FLASH_TEMPERATURE",
    defaultAlias: "gemini-1.5-flash",
    fallbackCtx: 32768,
  },
  brain: {
    modelKey: "LOCAL_COMPLEX_MODEL",
    ctxKey: "LOCAL_BRAIN_CTX",
    tempKey: "LOCAL_BRAIN_TEMPERATURE",
    defaultAlias: "gemini-2.5-pro",
    fallbackCtx: 131072,
  },
  ocr: {
    modelKey: "LOCAL_OCR_MODEL",
    ctxKey: "LOCAL_OCR_CTX",
    tempKey: "LOCAL_OCR_TEMPERATURE",
    defaultAlias: "gemini-1.5-pro-vision",
    fallbackCtx: 32768,
  },
} as const;

/** The settings bag as the config endpoint stores it. */
export type SlotSettings = Record<string, unknown>;

/** The alias a slot is currently on, or the slot's own default. */
export function aliasFor(slot: SlotId, settings: SlotSettings): string {
  const value = settings[SLOTS[slot].modelKey];
  return typeof value === "string" && value ? value : SLOTS[slot].defaultAlias;
}

/** Context window to open the editor with: the override, else the alias default. */
export function seedCtx(slot: SlotId, settings: SlotSettings, catalog: ModelCatalogMaps): number {
  const override = settings[SLOTS[slot].ctxKey];
  if (typeof override === "number" && override > 0) return override;
  return defaultCtxFor(catalog, aliasFor(slot, settings));
}

/** Temperature to open the editor with: the override, else the alias default. */
export function seedTemp(slot: SlotId, settings: SlotSettings, catalog: ModelCatalogMaps): number {
  const override = settings[SLOTS[slot].tempKey];
  if (typeof override === "number") return override;
  return defaultTempFor(catalog, aliasFor(slot, settings));
}

/** The GPU total the memory card opens with, in GB. */
export function seedGpuMemGb(settings: SlotSettings): number {
  const value = settings.LOCAL_GPU_MEM_GB;
  return typeof value === "number" && value > 0 ? value : 16;
}

export type Tuning = { ctx: number; temp: number };

/**
 * Re-derive a slot's tuning for a new alias.
 *
 * A value that still sits on the previous alias's default follows the alias; a
 * value the tenant changed stays. The temperature comparison uses the same
 * 0.01 tolerance the slider can express, so a value one slider step off the
 * default counts as "unchanged" rather than as a deliberate override.
 */
export function retuneForModel(
  slot: SlotId,
  prevAlias: string,
  nextAlias: string,
  current: Tuning,
  catalog: ModelCatalogMaps,
): Tuning {
  // `||` here is deliberate: a context window of 0 is not a real default, so it
  // counts as "unset" and the slot's own fallback applies. (The temperature needs
  // no such guard: 0.0 is a valid temperature, and `defaultTempFor` never returns
  // anything falsy but 0.)
  const prevCtxDefault = defaultCtxFor(catalog, prevAlias) || SLOTS[slot].fallbackCtx;
  const prevTempDefault = defaultTempFor(catalog, prevAlias);

  const keepCtx = current.ctx !== prevCtxDefault;
  const keepTemp = Math.abs(current.temp - prevTempDefault) >= 0.01;

  return {
    ctx: keepCtx ? current.ctx : defaultCtxFor(catalog, nextAlias),
    temp: keepTemp ? current.temp : defaultTempFor(catalog, nextAlias),
  };
}
