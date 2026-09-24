/**
 * display-names.test.ts — what the "Active pipeline" rows say.
 *
 * Two things can go wrong here. A row can name a model the run does not use —
 * the local default OCR is "same as the complex model", and a row that silently
 * showed the OCR setting instead would be blank. Or a row can show a raw alias,
 * which is what a tenant sees today for anything newer than the table.
 */

import { describe, expect, it } from "bun:test";
import {
  displayEmbedModel,
  displayOcrModel,
  displayStackMode,
  LOCAL_EMBED_DISPLAY,
  LOCAL_OCR_DISPLAY,
} from "./display-names";

/** The page passes its translator through; only the suffix matters here. */
const t = (key: string) =>
  key === "settings.models.suffixBrain"
    ? "(Brain)"
    : key === "settings.models.suffixSameAsComplex"
      ? "(same as Complex)"
      : key === "settings.models.stackModeChat"
        ? "Chat"
        : key === "settings.models.stackModeIngest"
          ? "Ingest"
          : key === "settings.models.stackModeBrain"
            ? "Brain"
            : key;

describe("LOCAL_OCR_DISPLAY", () => {
  it("gives every alias a name that is not the alias", () => {
    for (const [alias, name] of Object.entries(LOCAL_OCR_DISPLAY)) {
      expect(name.length).toBeGreaterThan(0);
      expect(name).not.toBe(alias);
    }
  });

  it("maps the vision aliases the backend catalog uses", () => {
    expect(LOCAL_OCR_DISPLAY["gemini-1.5-pro-vision"]).toBe("Qwen3-VL-8B Thinking");
    expect(LOCAL_OCR_DISPLAY["gemini-big-brain"]).toBe("Qwen3-VL-32B Thinking");
    expect(LOCAL_OCR_DISPLAY["gemini-ocr-2"]).toBe("DeepSeek OCR 2");
  });

  it("maps the embedding aliases in the same table as cloud's", () => {
    expect(LOCAL_EMBED_DISPLAY["Xenova/all-MiniLM-L6-v2"]).toBe("MiniLM-L6 v2");
    expect(LOCAL_EMBED_DISPLAY["gemini-embedding-001"]).toBe("Gemini Embedding 001");
  });
});

describe("displayOcrModel", () => {
  it("uses the configured local OCR alias", () => {
    const name = displayOcrModel(
      { LOCAL_OCR_MODEL: "gemini-vl-8b" },
      { isLocal: true, isBigBrain: false },
      t,
    );
    expect(name).toBe("Qwen3-VL-8B");
  });

  it("says the complex model stands in when no OCR model is set", () => {
    // The label is the point: without it the row looks like a mis-configuration.
    const name = displayOcrModel(
      { LOCAL_OCR_MODEL: null, LOCAL_COMPLEX_MODEL: "gemini-2.5-pro" },
      { isLocal: true, isBigBrain: false },
      t,
    );
    expect(name).toBe("Qwen3.5 9B (same as Complex)");
  });

  it("falls back to the flash alias when neither is set", () => {
    expect(displayOcrModel(undefined, { isLocal: true, isBigBrain: false }, t)).toBe(
      "Qwen3.5 4B (same as Complex)",
    );
  });

  it("labels the complex model as Brain in big_brain mode", () => {
    const name = displayOcrModel(
      { LOCAL_OCR_MODEL: "gemini-vl-8b", LOCAL_COMPLEX_MODEL: "gemini-big-brain" },
      { isLocal: true, isBigBrain: true },
      t,
    );
    expect(name).toBe("Qwen3-VL-32B Thinking (Brain)");
  });

  it("ignores the OCR setting in big_brain mode", () => {
    // The brain slot holds the complex model; showing the OCR pick would name a
    // model that is not loaded.
    const name = displayOcrModel(
      { LOCAL_OCR_MODEL: "gemini-vl-4b", LOCAL_COMPLEX_MODEL: "gemini-big-brain" },
      { isLocal: true, isBigBrain: true },
      t,
    );
    expect(name).not.toContain("Qwen3-VL-4B");
  });

  it("prefers the cloud OCR model, then the complex one, then the default", () => {
    const cloud = { isLocal: false, isBigBrain: false };
    expect(displayOcrModel({ CLOUD_OCR_MODEL: "gemini-2.5-pro" }, cloud, t)).toBe("gemini-2.5-pro");
    expect(
      displayOcrModel({ CLOUD_OCR_MODEL: null, CLOUD_COMPLEX_MODEL: "gemini-2.5-flash" }, cloud, t),
    ).toBe("gemini-2.5-flash");
    expect(displayOcrModel(undefined, cloud, t)).toBe("Gemini 2.5 Pro");
  });

  it("shows an unlisted alias as itself rather than blank", () => {
    const name = displayOcrModel(
      { LOCAL_OCR_MODEL: "gemma-9-new" },
      { isLocal: true, isBigBrain: false },
      t,
    );
    expect(name).toBe("gemma-9-new");
  });
});

describe("displayStackMode", () => {
  it("names the mode the way the slider names it", () => {
    expect(displayStackMode("conversation", t)).toBe("Chat");
    expect(displayStackMode("ingestion", t)).toBe("Ingest");
    expect(displayStackMode("big_brain", t)).toBe("Brain");
  });

  it("names the hidden modes by the segment they belong to", () => {
    // `flash`, `ingestion-full` and `ocr-solo` are internal values: the reader
    // sees the three segments of the slider, never these.
    expect(displayStackMode("flash", t)).toBe("Chat");
    expect(displayStackMode("ingestion-full", t)).toBe("Ingest");
    expect(displayStackMode("ocr-solo", t)).toBe("Ingest");
  });

  it("shows an unknown mode as itself rather than as a wrong segment", () => {
    expect(displayStackMode("mystery_mode", t)).toBe("mystery_mode");
  });
});

describe("displayEmbedModel", () => {
  it("names a known local embedder", () => {
    expect(displayEmbedModel({ LOCAL_EMBED_MODEL: "Xenova/gte-small" }, true)).toBe("GTE Small");
  });

  it("defaults to MiniLM when the setting is empty", () => {
    // Matches what the backend resolves an empty setting to.
    expect(displayEmbedModel(undefined, true)).toBe("MiniLM-L6 v2");
    expect(displayEmbedModel({ LOCAL_EMBED_MODEL: "" }, true)).toBe("MiniLM-L6 v2");
  });

  it("strips the Hugging Face org prefix from an unlisted local alias", () => {
    expect(displayEmbedModel({ LOCAL_EMBED_MODEL: "Xenova/bge-new" }, true)).toBe("bge-new");
  });

  it("does not strip anything from a cloud alias", () => {
    expect(displayEmbedModel({ CLOUD_EMBED_MODEL: "text-embedding-3-large" }, false)).toBe(
      "OpenAI Embed 3 Large",
    );
    expect(displayEmbedModel({ CLOUD_EMBED_MODEL: "voyage-3" }, false)).toBe("voyage-3");
  });

  it("defaults to the Gemini embedder in cloud mode", () => {
    expect(displayEmbedModel(undefined, false)).toBe("Gemini Embedding 001");
  });
});
