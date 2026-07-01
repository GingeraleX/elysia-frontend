/**
 * The model lists the pickers offer, when the list is not the provider's own.
 *
 * The embedder, the extraction slot and the re-ranker are the choices the
 * editor hardcodes rather than reading from the models endpoint: a fixed set of
 * hosted or local encoders, a shortlist of aliases with the weight they load,
 * and the cross-encoders that re-rank the retrieved records.
 * They used to be array literals inside JSX, which put a model's size and
 * description in the middle of a combobox prop.
 */

export type ModelChoice = { value: string; label: string };

/** Hosted embedders — the dimension is part of the choice, not a detail. */
export const CLOUD_EMBEDDING_MODELS: ModelChoice[] = [
  { value: "gemini-embedding-001", label: "Gemini Embedding 001  (3072-dim)" },
  { value: "text-embedding-3-small", label: "OpenAI Embed 3 Small  (1536-dim)" },
  { value: "text-embedding-3-large", label: "OpenAI Embed 3 Large  (3072-dim)" },
];

/** Local encoders, smallest first — the fast one is the default for a reason. */
export const LOCAL_EMBEDDING_MODELS: ModelChoice[] = [
  { value: "Xenova/all-MiniLM-L6-v2", label: "MiniLM-L6 v2  (Fast · 384-dim)" },
  { value: "Xenova/all-mpnet-base-v2", label: "MPNet Base v2  (Best quality · 768-dim)" },
  { value: "Xenova/gte-small", label: "GTE Small  (Structured data · 384-dim)" },
  {
    value: "Xenova/paraphrase-multilingual-MiniLM-L12-v2",
    label: "Multilingual MiniLM  (96 langs · 384-dim)",
  },
];

/**
 * The offline extraction shortlist: vision models grouped by whether they fit
 * alongside the flash and brain slots, then the text-only fallbacks, then the
 * dedicated OCR weights. The leading entry (empty value) means "same as the
 * complex model" and is added by the component, because it is translated.
 */
export const LOCAL_EXTRACTION_MODELS: ModelChoice[] = [
  // ── With full stack (Flash + Brain + OCR, ~14 GB total) ───────
  { value: "gemini-1.5-pro-vision", label: "★ Qwen3-VL-8B Thinking  (OCR · vision · 32k ctx)" },
  { value: "gemini-vl-8b", label: "Qwen3-VL-8B Instruct  (~5.5 GB · with stack)" },
  { value: "gemini-vl-4b-think", label: "Qwen3-VL-4B Thinking  (~3.5 GB · with stack)" },
  { value: "gemini-vl-4b", label: "Qwen3-VL-4B Instruct  (~3.5 GB · with stack)" },
  { value: "gemini-vl-2b-think", label: "Qwen3-VL-2B Thinking  (~2.2 GB · with stack)" },
  { value: "gemini-vl-2b", label: "Qwen3-VL-2B Instruct  (~2.2 GB · with stack)" },
  // ── Gemma 4 multimodal (port :8084) ──────────────────────────
  { value: "gemma-4-e2b", label: "Gemma 4 E2B  (~4 GB · 128k ctx · vision)" },
  { value: "gemma-4-e4b", label: "Gemma 4 E4B  (~6 GB · 128k ctx · vision)" },
  // ── Heavy (needs most VRAM) ──────────────────────────────────
  { value: "gemini-vl-30b", label: "Qwen3-VL-30B-A3B Thinking  (~18 GB)" },
  { value: "gemma-4-26b", label: "Gemma 4 26B MoE  (~18 GB · 256k ctx · vision)" },
  { value: "gemma-4-31b", label: "Gemma 4 31B  (~20 GB · 256k ctx · vision)" },
  // gemini-vl-32b removed — use Big Brain mode instead (stack mode slider)
  // ── Text-only (no vision, no mmproj) ─────────────────────────
  { value: "gemini-2.5-pro", label: "Qwen3.5 9B  (Thinking · text only)" },
  { value: "gemini-1.5-pro", label: "DeepSeek R1 14B  (Expert · text only)" },
  { value: "gemini-1.5-flash", label: "Qwen3.5 4B  (Balanced · text only)" },
  { value: "gemini-1.5-flash-8b", label: "Qwen3.5 2B  (Fast · text only)" },
  { value: "gemini-2.5-flash-lite", label: "Qwen3.5 0.8B  (Ultra-fast · text only)" },
  // ── Dedicated OCR ────────────────────────────────────────────
  { value: "gemini-ocr-2", label: "DeepSeek OCR 2  (Document OCR · manual GGUF load)" },
];

/**
 * The hosted extraction aliases. `auto` is the provider's own routing alias —
 * the default cloud deployment exposes exactly that one.
 */
export const CLOUD_EXTRACTION_MODELS: ModelChoice[] = [
  { value: "auto", label: "Auto" },
  { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro  (Best quality)" },
  { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash  (Fast · recommended)" },
  { value: "gemini-2.0-flash-001", label: "Gemini 2.0 Flash  (Lightweight)" },
  { value: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite  (Cheapest)" },
];

/**
 * The hosted re-rankers.
 *
 * A re-ranker reads every retrieved record against the question and puts the
 * ones that answer it first. The gateway serves Cohere's re-rank models under
 * their own names; the first entry is the one it routes to by default.
 */
export const CLOUD_RERANK_MODELS: ModelChoice[] = [
  { value: "rerank", label: "Rerank  (Default · multilingual)" },
  { value: "rerank-v3.5", label: "Rerank v3.5  (Best quality)" },
  { value: "rerank-multilingual-v3.0", label: "Rerank Multilingual v3.0" },
  { value: "rerank-english-v3.0", label: "Rerank English v3.0  (Fastest · English only)" },
];

/**
 * The local re-rankers.
 *
 * Cross-encoders that ship ONNX weights, so `transformers.js` runs them on the
 * box with no server to install. Ordered by size: the small ones are the ones a
 * CPU can afford.
 */
export const LOCAL_RERANK_MODELS: ModelChoice[] = [
  { value: "Xenova/ms-marco-MiniLM-L-6-v2", label: "MiniLM-L6 v2  (Fast · 6 layers)" },
  { value: "Xenova/ms-marco-TinyBERT-L-2-v2", label: "TinyBERT-L2 v2  (Fastest · 2 layers)" },
  { value: "Xenova/ms-marco-MiniLM-L-12-v2", label: "MiniLM-L12 v2  (Best quality · 12 layers)" },
  { value: "Xenova/bge-reranker-base", label: "BGE Reranker Base  (Multilingual)" },
];
