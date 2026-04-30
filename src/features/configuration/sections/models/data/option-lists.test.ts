/**
 * option-lists.test.ts — the two pickers that do not read the models endpoint.
 *
 * The embedder and the extraction slot are hardcoded lists, so nothing on the
 * backend will notice when one of them is wrong: a duplicate value makes two rows
 * select the same model, and a missing default leaves the combobox showing an
 * alias the list cannot display.
 */

import { describe, expect, it } from "bun:test";
import { at } from "@/lib/narrow";
import {
  CLOUD_EMBEDDING_MODELS,
  CLOUD_EXTRACTION_MODELS,
  LOCAL_EMBEDDING_MODELS,
  LOCAL_EXTRACTION_MODELS,
  type ModelChoice,
} from "./option-lists";

const lists: [string, ModelChoice[]][] = [
  ["cloud embedding", CLOUD_EMBEDDING_MODELS],
  ["local embedding", LOCAL_EMBEDDING_MODELS],
  ["local extraction", LOCAL_EXTRACTION_MODELS],
  ["cloud extraction", CLOUD_EXTRACTION_MODELS],
];

describe("the hardcoded model lists", () => {
  for (const [name, list] of lists) {
    it(`${name}: offers each alias once, with a label`, () => {
      const values = list.map((choice) => choice.value);
      expect(new Set(values).size).toBe(values.length);
      for (const choice of list) {
        expect(choice.value.trim().length).toBeGreaterThan(0);
        expect(choice.label.trim().length).toBeGreaterThan(0);
      }
    });
  }

  it("uses the local encoder the settings default to", () => {
    // LOCAL_EMBED_MODEL falls back to this exact alias in the settings type.
    expect(at(LOCAL_EMBEDDING_MODELS).value).toBe("Xenova/all-MiniLM-L6-v2");
  });

  it("uses the cloud embedder the settings default to", () => {
    expect(at(CLOUD_EMBEDDING_MODELS).value).toBe("gemini-embedding-001");
  });

  it("offers the alias the OCR slot seeds itself with", () => {
    // slot-tuning's OCR default alias must be selectable, or the slot opens on a
    // model the picker cannot show.
    expect(LOCAL_EXTRACTION_MODELS.map((choice) => choice.value)).toContain(
      "gemini-1.5-pro-vision",
    );
  });

  it("leaves the translated auto entry to the component", () => {
    // The empty value means "same as the complex model" and is translated, so it
    // must not be hardcoded here with an English label.
    for (const list of [LOCAL_EXTRACTION_MODELS, CLOUD_EXTRACTION_MODELS]) {
      expect(list.some((choice) => choice.value === "")).toBe(false);
    }
  });

  it("offers the cloud routing alias", () => {
    expect(CLOUD_EXTRACTION_MODELS.map((choice) => choice.value)).toContain("auto");
  });

  it("lists the dedicated OCR weight offline", () => {
    expect(LOCAL_EXTRACTION_MODELS.map((choice) => choice.value)).toContain("gemini-ocr-2");
  });
});
