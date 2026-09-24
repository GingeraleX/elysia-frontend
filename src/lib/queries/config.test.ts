/**
 * config.test.ts — the decoder that builds a settings object.
 *
 * `withDefaults` copies the keys its template declares and takes the incoming
 * value only when it is the same kind of primitive. A key whose template holds
 * `null` is the exception: null means "the tenant chose nothing yet", so a
 * string there IS a choice and has to survive.
 *
 * It did not. The decoder dropped the string, so the pickers for the OCR slot
 * and for the re-ranker read "off" whatever the tenant had saved — and the
 * tenant could not turn the re-ranker on at all.
 */
import { describe, expect, it } from "bun:test";
import { asSettings, EMPTY_SETTINGS } from "./config";

describe("the settings decoder", () => {
  it("keeps the model the tenant chose, for a slot whose template holds null", () => {
    expect(asSettings({ CLOUD_RERANK_MODEL: "rerank-v3.5" }).CLOUD_RERANK_MODEL).toBe(
      "rerank-v3.5",
    );
    expect(asSettings({ LOCAL_RERANK_MODEL: "Xenova/bge-reranker-base" }).LOCAL_RERANK_MODEL).toBe(
      "Xenova/bge-reranker-base",
    );
  });

  it("keeps the OCR slot's choice too — the same rule, the same defect", () => {
    expect(asSettings({ CLOUD_OCR_MODEL: "auto" }).CLOUD_OCR_MODEL).toBe("auto");
  });

  it("reads 'not chosen' as null, not as an empty model", () => {
    expect(asSettings({ CLOUD_RERANK_MODEL: null }).CLOUD_RERANK_MODEL).toBeNull();
    expect(asSettings({}).CLOUD_RERANK_MODEL).toBeNull();
  });

  it("does not let another kind of value into a slot", () => {
    // A number is not a model name: it would be offered as a custom entry the
    // provider cannot serve.
    expect(asSettings({ CLOUD_RERANK_MODEL: 42 }).CLOUD_RERANK_MODEL).toBeNull();
  });

  it("keeps the re-ranker off until the tenant asks for it", () => {
    // Re-ranking costs one extra call per collection per turn, so it is opt-in:
    // the default has to be "not chosen" rather than a model.
    expect(EMPTY_SETTINGS.CLOUD_RERANK_MODEL).toBeNull();
    expect(EMPTY_SETTINGS.LOCAL_RERANK_MODEL).toBeNull();
  });
});
