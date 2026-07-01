/**
 * catalog.test.ts — the three-layer lookup and the alias list.
 *
 * The editor answers "what should this model default to?" from the backend
 * catalog, then the static tables, then a hard fallback. That precedence was
 * four closures inside the component; here it is four functions that take the
 * catalog as an argument, so each layer can be isolated.
 */

import { describe, expect, it } from "bun:test";
import type { ModelCatalogMaps } from "@/features/configuration/hooks/use-model-catalog";
import type { ModelProvider } from "@/domain/objects";
import {
  defaultCtxFor,
  defaultTempFor,
  kvPerKTokenFor,
  maxCtxFor,
  modelOptionsFor,
  restrictsToDownloaded,
  type ModelsData,
} from "./catalog";

const EMPTY: ModelCatalogMaps = { maxCtx: {}, defaultCtx: {}, defaultTemp: {}, kvPerKToken: {} };

const catalog = (overrides: Partial<ModelCatalogMaps>): ModelCatalogMaps => ({
  ...EMPTY,
  ...overrides,
});

const model = (name: string): ModelProvider[string] => ({
  name,
  api_keys: [],
  speed: "fast",
  accuracy: "high",
});

describe("maxCtxFor", () => {
  it("prefers the backend catalog", () => {
    // The alias exists in the static table too, so this fails if the layers are
    // read in the wrong order.
    expect(maxCtxFor(catalog({ maxCtx: { "gemini-ocr-2": 65536 } }), "gemini-ocr-2")).toBe(65536);
  });

  it("falls back to the static table when the catalog has no row", () => {
    expect(maxCtxFor(EMPTY, "gemini-ocr-2")).toBe(8192);
  });

  it("falls back to 32k for an alias nobody knows", () => {
    expect(maxCtxFor(EMPTY, "not-a-model")).toBe(32768);
  });
});

describe("defaultCtxFor", () => {
  it("prefers the backend catalog", () => {
    expect(defaultCtxFor(catalog({ defaultCtx: { "gemini-ocr-2": 4096 } }), "gemini-ocr-2")).toBe(
      4096,
    );
  });

  it("falls back to the static table", () => {
    expect(defaultCtxFor(EMPTY, "gemini-2.5-pro")).toBe(131072);
  });

  it("falls back to 32k for an unknown alias", () => {
    expect(defaultCtxFor(EMPTY, "not-a-model")).toBe(32768);
  });
});

describe("defaultTempFor", () => {
  it("prefers the backend catalog", () => {
    expect(defaultTempFor(catalog({ defaultTemp: { "gemini-ocr-2": 1.2 } }), "gemini-ocr-2")).toBe(
      1.2,
    );
  });

  it("keeps a catalog temperature of zero", () => {
    // 0.0 is a real temperature (deterministic sampling), not "unset".
    expect(defaultTempFor(catalog({ defaultTemp: { m: 0 } }), "m")).toBe(0);
  });

  it("falls back to the static table, then 0.7", () => {
    expect(defaultTempFor(EMPTY, "gemini-ocr-2")).toBe(0);
    expect(defaultTempFor(EMPTY, "not-a-model")).toBe(0.7);
  });
});

describe("kvPerKTokenFor", () => {
  it("prefers the backend catalog", () => {
    expect(
      kvPerKTokenFor(catalog({ kvPerKToken: { "gemini-2.5-pro": 0.5 } }), "gemini-2.5-pro"),
    ).toBe(0.5);
  });

  it("falls back to the static table", () => {
    expect(kvPerKTokenFor(EMPTY, "gemini-2.5-pro")).toBe(0.115);
  });

  it("returns undefined for an unknown alias rather than inventing a cost", () => {
    expect(kvPerKTokenFor(EMPTY, "not-a-model")).toBeUndefined();
  });
});

describe("restrictsToDownloaded", () => {
  it("limits a tenant admin to the weights on the machine", () => {
    expect(restrictsToDownloaded("local", false)).toBe(true);
  });

  it("leaves the owner the whole local catalogue", () => {
    // The owner manages the library, so they must be able to see — and start
    // downloading — a weight that is not there yet.
    expect(restrictsToDownloaded("local", true)).toBe(false);
  });

  it("never restricts a cloud provider", () => {
    // Cloud weights are not on this machine, so there is nothing to restrict
    // them to.
    expect(restrictsToDownloaded("cloud", false)).toBe(false);
    expect(restrictsToDownloaded("cloud", true)).toBe(false);
  });
});

describe("modelOptionsFor", () => {
  const modelsData: ModelsData = {
    local: { "alias-b": model("Brain"), "alias-a": model("alias-a") },
    cloud: { "gemini-2.5-pro": model("Gemini 2.5 Pro") },
  };

  it("returns nothing without model data or a provider", () => {
    expect(modelOptionsFor(null, "local", null)).toEqual([]);
    expect(modelOptionsFor(modelsData, "", null)).toEqual([]);
    expect(modelOptionsFor(modelsData, "missing", null)).toEqual([]);
  });

  it("labels an alias with its display name, or the alias itself", () => {
    expect(modelOptionsFor(modelsData, "local", null)).toEqual([
      { value: "alias-b", label: "Brain" },
      { value: "alias-a", label: "alias-a" },
    ]);
  });

  it("hides the weights that are not on the box", () => {
    expect(modelOptionsFor(modelsData, "local", new Set(["alias-a"]))).toEqual([
      { value: "alias-a", label: "alias-a" },
    ]);
  });

  it("shows everything when the downloaded set is empty", () => {
    // An empty set means "the library is unknown", not "nothing is installed".
    expect(modelOptionsFor(modelsData, "local", new Set())).toHaveLength(2);
  });
});
