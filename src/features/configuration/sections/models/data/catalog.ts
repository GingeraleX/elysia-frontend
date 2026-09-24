/**
 * The lookups the slot tuning controls read.
 *
 * Three layers answer "what is this alias's context window / default
 * temperature / KV cost": the backend catalog, then the static tables, then a
 * hard fallback. The editor had those merges inline as four closures over the
 * live catalog, which meant the precedence order was only visible by reading
 * them in order — and could not be tested at all.
 *
 * Every function here is pure and takes the catalog as an argument, so the
 * precedence is a fact a test can state.
 */

import type { ModelCatalogMaps } from "@/features/configuration/hooks/use-model-catalog";
import type { ComboboxOption } from "../../../setting-combobox";
import type { ModelProvider } from "@/domain/objects";
import {
  ALIAS_DEFAULT_CTX,
  ALIAS_DEFAULT_TEMP,
  ALIAS_KV_PER_KTOKEN,
  ALIAS_MAX_CTX,
  FALLBACK_DEFAULT_CTX,
  FALLBACK_MAX_CTX,
  FALLBACK_TEMP,
} from "./model-defaults";

/** `modelsData` as the models endpoint returns it: provider → alias → model. */
export type ModelsData = { [key: string]: ModelProvider };

/**
 * The largest context window the alias supports — the context selector's ceiling.
 * Unknown aliases get the generic 32k, because offering less than a model can do
 * is a worse guess than offering the common case.
 */
export function maxCtxFor(catalog: ModelCatalogMaps, alias: string): number {
  return catalog.maxCtx[alias] ?? ALIAS_MAX_CTX[alias] ?? FALLBACK_MAX_CTX;
}

/** The context size the alias is meant to run at — the slider's starting point. */
export function defaultCtxFor(catalog: ModelCatalogMaps, alias: string): number {
  return catalog.defaultCtx[alias] ?? ALIAS_DEFAULT_CTX[alias] ?? FALLBACK_DEFAULT_CTX;
}

/** The temperature the alias is meant to run at. */
export function defaultTempFor(catalog: ModelCatalogMaps, alias: string): number {
  return catalog.defaultTemp[alias] ?? ALIAS_DEFAULT_TEMP[alias] ?? FALLBACK_TEMP;
}

/**
 * KV-cache cost in GB per 1000 context tokens, or `undefined` for an alias the
 * catalog and the tables both do not know — the readout shows no cost at all
 * rather than a made-up one.
 */
export function kvPerKTokenFor(catalog: ModelCatalogMaps, alias: string): number | undefined {
  return catalog.kvPerKToken[alias] ?? ALIAS_KV_PER_KTOKEN[alias];
}

/**
 * Whether the alias list for a provider must be limited to the weights that are
 * actually on the machine.
 *
 * Only the local stack keeps weights on a disk, so only it can be restricted.
 * The OWNER manages the library itself and therefore sees the whole catalogue;
 * a tenant admin may only choose from what is downloaded, because a weight that
 * is not there cannot be served.
 *
 * This was a condition written inside the editor, where a mistyped variable
 * silently turned the restriction off — so it lives here, where a test can hold
 * it to account.
 */
export function restrictsToDownloaded(provider: string, isOwner: boolean): boolean {
  return provider === "local" && !isOwner;
}

/**
 * The aliases a provider offers, as combobox options.
 *
 * `restrictTo` is the set of weights actually downloaded on the box: when it is
 * non-empty it wins, so a tenant admin cannot select a model the machine does
 * not have. An empty or absent set means "library unknown", and the full list is
 * offered instead of nothing.
 */
export function modelOptionsFor(
  modelsData: ModelsData | null,
  provider: string,
  restrictTo: ReadonlySet<string> | null,
): ComboboxOption[] {
  if (!modelsData || !provider) return [];
  const providerModels = modelsData[provider];
  if (!providerModels) return [];

  const entries = Object.entries(providerModels);
  const restrict = restrictTo !== null && restrictTo.size > 0;
  const visible = restrict ? entries.filter(([id]) => restrictTo.has(id)) : entries;

  return visible.map(([id, info]) => ({
    value: id,
    label: info.name && info.name !== id ? info.name : id,
  }));
}
