/**
 * Model aliases → the short names the import page shows.
 *
 * A tenant configures `gemini-vl-8b` or `Xenova/all-MiniLM-L6-v2`; the read-out
 * under the collection name should say "Qwen3-VL-8B" and "MiniLM-L6 v2". The two
 * tables are the whole mapping, and an alias that is not in them is shown as
 * itself (with the Hugging Face org prefix stripped for embeddings, because
 * "Xenova/all-MiniLM-L6-v2" is not a name anyone wants to read in a slot row).
 */

import { type Settings } from "@/domain/objects";

/** Local OCR / extraction aliases → display names. */
export const LOCAL_OCR_DISPLAY: Record<string, string> = {
  "gemini-ocr-2": "DeepSeek OCR 2",
  "gemini-1.5-pro-vision": "Qwen3-VL-8B Thinking",
  "gemini-vl-8b": "Qwen3-VL-8B",
  "gemini-vl-8b-think": "Qwen3-VL-8B Thinking",
  "gemini-vl-4b": "Qwen3-VL-4B",
  "gemini-vl-4b-think": "Qwen3-VL-4B Thinking",
  "gemini-vl-2b": "Qwen3-VL-2B",
  "gemini-vl-2b-think": "Qwen3-VL-2B Thinking",
  "gemini-vl-30b": "Qwen3-VL-30B",
  "gemini-vl-32b": "Qwen3-VL-32B Thinking",
  "gemini-big-brain": "Qwen3-VL-32B Thinking",
  // Text-only OCR aliases
  "gemini-2.5-pro": "Qwen3.5 9B",
  "gemini-1.5-pro": "DeepSeek R1 14B",
  "gemini-1.5-flash": "Qwen3.5 4B",
  "gemini-1.5-flash-8b": "Qwen3.5 2B",
  "gemini-2.5-flash-lite": "Qwen3.5 0.8B",
  // Gemma 4 — spread across all three slots (flash/brain/ocr) like any other family
  "gemma-4-e2b-flash": "Gemma 4 E2B (Flash · 4 GB)",
  "gemma-4-e4b-brain": "Gemma 4 E4B (Brain · 6 GB)",
  "gemma-4-e2b": "Gemma 4 E2B (OCR · 4 GB)",
  "gemma-4-e4b": "Gemma 4 E4B (OCR · 6 GB)",
  "gemma-4-26b": "Gemma 4 26B-A4B MoE (18 GB)",
  "gemma-4-31b": "Gemma 4 31B (20 GB)",
};

/** Embedding aliases → display names. Cloud and local live in one table. */
export const LOCAL_EMBED_DISPLAY: Record<string, string> = {
  "Xenova/all-MiniLM-L6-v2": "MiniLM-L6 v2",
  "Xenova/all-mpnet-base-v2": "MPNet Base v2",
  "Xenova/gte-small": "GTE Small",
  "Xenova/paraphrase-multilingual-MiniLM-L12-v2": "Multilingual MiniLM",
  "gemini-embedding-001": "Gemini Embedding 001",
  "text-embedding-3-small": "OpenAI Embed 3 Small",
  "text-embedding-3-large": "OpenAI Embed 3 Large",
};

/** The stack the extraction row describes. */
export interface ExtractionFlags {
  isLocal: boolean;
  isBigBrain: boolean;
}

/**
 * The name to show for the extraction slot.
 *
 * Three local cases and one cloud case, and each says something different:
 *  - Big Brain: the complex model *is* the extractor, so it is labelled Brain;
 *  - no OCR model configured: the complex model stands in, and the label says so
 *    rather than implying the user picked it;
 *  - otherwise the configured OCR model.
 * Cloud falls back through the OCR model, then the complex model, then the
 * product's default, because either setting can be empty on an old config.
 */
export function displayOcrModel(
  settings: Partial<Settings> | undefined,
  flags: ExtractionFlags,
  t: (key: string) => string,
): string {
  if (!flags.isLocal) {
    return settings?.CLOUD_OCR_MODEL || settings?.CLOUD_COMPLEX_MODEL || "Gemini 2.5 Pro";
  }
  if (flags.isBigBrain) {
    const raw = settings?.LOCAL_COMPLEX_MODEL || "gemini-big-brain";
    return `${LOCAL_OCR_DISPLAY[raw] ?? raw} ${t("settings.models.suffixBrain")}`;
  }
  const raw = settings?.LOCAL_OCR_MODEL || "";
  if (!raw) {
    const complexRaw = settings?.LOCAL_COMPLEX_MODEL || "gemini-1.5-flash";
    return `${LOCAL_OCR_DISPLAY[complexRaw] ?? complexRaw} ${t("settings.models.suffixSameAsComplex")}`;
  }
  return LOCAL_OCR_DISPLAY[raw] ?? raw;
}

/**
 * The internal stack mode → the label the slider shows for it.
 *
 * The slider draws three segments; the backend names more modes than that
 * (`flash`, `ingestion-full`, `ocr-solo` are all internal values that resolve
 * to a segment). The words themselves come from the locale bundles, so the
 * import page and the slider can never disagree about what a mode is called.
 */
const STACK_MODE_LABEL_KEYS: Record<string, string> = {
  conversation: "settings.models.stackModeChat",
  flash: "settings.models.stackModeChat",
  ingestion: "settings.models.stackModeIngest",
  "ingestion-full": "settings.models.stackModeIngest",
  "ocr-solo": "settings.models.stackModeIngest",
  big_brain: "settings.models.stackModeBrain",
};

/**
 * The name to show for the stack mode.
 *
 * A warning that says "switch to ingestion mode" is useless if the reader
 * cannot tell what the slider calls that mode, so the import page speaks the
 * slider's language.
 */
export function displayStackMode(stackMode: string, t: (key: string) => string): string {
  const key = STACK_MODE_LABEL_KEYS[stackMode];
  return key ? t(key) : stackMode;
}

/**
 * The name to show for the embedding slot.
 *
 * Local falls back to MiniLM and strips the org prefix from an unlisted alias;
 * cloud falls back to the Gemini embedder. Both defaults match what the backend
 * resolves an empty setting to, so the row never claims a model that is not used.
 */
export function displayEmbedModel(
  settings: Partial<Settings> | undefined,
  isLocal: boolean,
): string {
  if (isLocal) {
    const raw = settings?.LOCAL_EMBED_MODEL || "Xenova/all-MiniLM-L6-v2";
    return LOCAL_EMBED_DISPLAY[raw] ?? raw.replace("Xenova/", "");
  }
  const raw = settings?.CLOUD_EMBED_MODEL || "gemini-embedding-001";
  return LOCAL_EMBED_DISPLAY[raw] ?? raw;
}
