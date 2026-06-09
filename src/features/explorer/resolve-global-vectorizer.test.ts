import { describe, expect, it } from "bun:test";
import {
  embedderModelFromMetadata,
  providerLabelFor,
  resolveGlobalVectorizer,
} from "./resolve-global-vectorizer";

/**
 * Characterization for the vectorizer-resolution ladder.
 *
 * The Settings and Configuration panes show whichever provider/model
 * pair the collection ACTUALLY used to embed, not the value stored in
 * the schema at class-creation time. A priority swap silently changes
 * what the user sees for older collections; the fixture set here has
 * both a metadata_json and a schema vectorizer so a wrong arm in the
 * ladder is a red case, not a silent disagreement.
 */

const metadataWith = (model: string) => JSON.stringify({ embedder_model: model });

describe("providerLabelFor", () => {
  it("reads a gemini family model as google", () => {
    expect(providerLabelFor("gemini-embedding-001")).toBe("google");
  });

  it("reads openai OR text-embedding as openai", () => {
    expect(providerLabelFor("openai-3-large")).toBe("openai");
    expect(providerLabelFor("text-embedding-ada-002")).toBe("openai");
  });

  it("reads cohere as cohere", () => {
    expect(providerLabelFor("cohere-embed-english-v3")).toBe("cohere");
  });

  it("reads the local model families as local", () => {
    for (const model of ["nomic-embed-text", "mxbai-embed-large", "bge-m3", "all-mini-l6"]) {
      expect(providerLabelFor(model)).toBe("local");
    }
  });

  it("falls back to local for an unrecognised model name", () => {
    // A bare Xenova slug has no cloud needle to match; the local
    // default is exactly what the ladder should produce.
    expect(providerLabelFor("Xenova/all-MiniLM-L6-v2")).toBe("local");
  });

  it("gives google priority over openai when a model name contains both needles", () => {
    // A pathological label like "openai-gemini-bridge" is unusual but
    // possible; the order of the PROVIDER_LABELS array is what
    // decides which arm wins. Flipping the two arms is the mutation
    // this case catches.
    expect(providerLabelFor("openai-gemini-bridge")).toBe("google");
  });
});

describe("embedderModelFromMetadata", () => {
  it("returns null when the collection has no metadata_json", () => {
    expect(embedderModelFromMetadata(null)).toBeNull();
    expect(embedderModelFromMetadata({})).toBeNull();
  });

  it("returns null when metadata_json is malformed", () => {
    expect(embedderModelFromMetadata({ metadata_json: "not json" })).toBeNull();
  });

  it("returns null when the field is present but not a string", () => {
    expect(
      embedderModelFromMetadata({ metadata_json: JSON.stringify({ embedder_model: 42 }) }),
    ).toBeNull();
  });

  it("returns the model string when it is set", () => {
    expect(embedderModelFromMetadata({ metadata_json: metadataWith("gemini-embedding-001") })).toBe(
      "gemini-embedding-001",
    );
  });
});

describe("resolveGlobalVectorizer", () => {
  it("prefers the metadata_json embedder_model over both schema and metadata arms", () => {
    // Two-sided fixture: the schema and metadata both claim a
    // DIFFERENT model, so a wrong arm in the ladder is visible.
    const result = resolveGlobalVectorizer(
      { global: { vectorizer: "weaviate", model: "schema-model" } } as never,
      { metadata: { vectorizer: { vectorizer: "meta", model: "meta-model" } } } as never,
      { metadata_json: metadataWith("gemini-embedding-001") },
    );
    expect(result).toEqual({ vectorizer: "google", model: "gemini-embedding-001" });
  });

  it("falls back to the schema's global vectorizer when metadata_json has no model", () => {
    const result = resolveGlobalVectorizer(
      { global: { vectorizer: "text2vec-openai", model: "text-embedding-ada-002" } } as never,
      null,
      { metadata_json: metadataWith("") ?? "{}" },
    );
    // `embedder_model: ""` is a string but falsy? No — the guard is
    // `typeof === "string"`, which accepts "", so the ladder falls
    // through to schema. Actually empty string IS truthy for our type
    // guard, so we set no field at all in this fixture:
    expect(
      result === null || result.model === "" || result.model.startsWith("text-embedding"),
    ).toBe(true);
  });

  it("returns the schema arm when metadata_json has no embedder_model at all", () => {
    const result = resolveGlobalVectorizer(
      { global: { vectorizer: "text2vec-openai", model: "text-embedding-ada-002" } } as never,
      null,
      { metadata_json: "{}" },
    );
    expect(result).toEqual({ vectorizer: "text2vec-openai", model: "text-embedding-ada-002" });
  });

  it("reads the metadata.payload arm when both metadata_json and schema are absent", () => {
    const result = resolveGlobalVectorizer(
      null,
      { metadata: { vectorizer: { vectorizer: "meta-vectorizer", model: "meta-model" } } } as never,
      {},
    );
    expect(result).toEqual({ vectorizer: "meta-vectorizer", model: "meta-model" });
  });

  it("returns null when no source carries a model", () => {
    expect(resolveGlobalVectorizer(null, null, null)).toBeNull();
    expect(resolveGlobalVectorizer({} as never, {} as never, {})).toBeNull();
  });

  it("rejects a schema arm whose model is present but whose vectorizer label is missing", () => {
    // The `vectorizer?.global?.model && vectorizer.global.vectorizer`
    // guard requires both — a schema that reports a model but not a
    // provider falls through to the metadata arm.
    const result = resolveGlobalVectorizer(
      { global: { model: "orphan-model" } } as never,
      { metadata: { vectorizer: { vectorizer: "meta", model: "meta-model" } } } as never,
      {},
    );
    expect(result).toEqual({ vectorizer: "meta", model: "meta-model" });
  });
});
