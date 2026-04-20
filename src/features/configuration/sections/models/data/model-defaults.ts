/**
 * The static fallback tables behind the slot tuning controls.
 *
 * The backend's model catalog is the source of truth; these tables are what the
 * editor can answer with before that round-trip lands, and what it falls back to
 * when an alias is missing from the catalog. They were four anonymous `const`s
 * in the middle of the models section, which meant the only way to learn what a
 * new model would default to was to read the component.
 *
 * Context is in tokens, KV cost in GB per 1000 context tokens. `CTX_OPTIONS` is
 * the ladder the context selector offers: fixed powers of two, so a tenant can
 * never author a size the router cannot serve.
 */

// ── Default temp/ctx tables — previously from ModelMemoryBar, now local ──────
// These provide instant UI defaults when a model dropdown changes, without
// waiting for the plan-stack API round-trip.
export const ALIAS_DEFAULT_TEMP: Record<string, number> = {
  "gemini-2.5-flash-lite": 0.7,
  "gemini-1.5-flash-8b": 0.7,
  "gemini-1.5-flash": 0.7,
  "gemini-2.0-flash": 0.7,
  "gemini-2.5-flash": 0.7,
  "deepseek-r1-1.5b": 0.6,
  "gemini-2.5-pro": 0.7,
  "gemini-2.5-pro-preview": 0.7,
  "deepseek-r1-7b": 0.6,
  "deepseek-r1-8b": 0.6,
  "deepseek-r1-llama-8b": 0.6,
  "deepseek-r1-14b": 0.6,
  "gemini-1.5-pro-vision": 1.0,
  "gemini-vl-2b": 0.7,
  "gemini-vl-2b-think": 1.0,
  "gemini-vl-4b": 0.7,
  "gemini-vl-4b-think": 1.0,
  "gemini-vl-8b": 0.7,
  "gemini-vl-8b-think": 1.0,
  "gemini-ocr-2": 0.0,
  "gemini-vl-30b": 1.0,
  "gemini-vl-30b-instruct": 0.7,
  "gemini-big-brain": 1.0,
  // Gemma 4 slot (port 8084) — Google-recommended defaults: temp=1.0, top_p=0.95, top_k=64
  "gemma-4-e2b": 1.0,
  "gemma-4-e4b": 1.0,
  "gemma-4-26b": 1.0,
  "gemma-4-31b": 1.0,
};

/**
 * Architecture maximum context window (modelMaxCtx) — upper bound for the context slider.
 * Qwen3.5 / Qwen3-VL = 262144 (256K), DeepSeek-R1 = 131072 (128K), OCR-2 = 8192 (8K).
 */
export const ALIAS_MAX_CTX: Record<string, number> = {
  "gemini-2.5-flash-lite": 262144,
  "gemini-1.5-flash-8b": 262144,
  "gemini-1.5-flash": 262144,
  "gemini-2.0-flash": 262144,
  "gemini-2.5-flash": 262144,
  "deepseek-r1-1.5b": 131072,
  "gemini-2.5-pro": 262144,
  "gemini-2.5-pro-preview": 262144,
  "deepseek-r1-7b": 131072,
  "deepseek-r1-8b": 131072,
  "deepseek-r1-llama-8b": 131072,
  "deepseek-r1-14b": 131072,
  "gemini-1.5-pro-vision": 262144,
  "gemini-vl-2b": 262144,
  "gemini-vl-2b-think": 262144,
  "gemini-vl-4b": 262144,
  "gemini-vl-4b-think": 262144,
  "gemini-vl-8b": 262144,
  "gemini-vl-8b-think": 262144,
  "gemini-ocr-2": 8192,
  "gemini-vl-30b": 262144,
  "gemini-vl-30b-instruct": 262144,
  "gemini-big-brain": 262144,
  // Gemma 4 — E2B/E4B: 128K; 26B/31B: 256K
  "gemma-4-e2b": 131072,
  "gemma-4-e4b": 131072,
  "gemma-4-26b": 262144,
  "gemma-4-31b": 262144,
};

/**
 * Default runtime context size (ctxSize) — initial slider position and VRAM-safe default.
 * These match the ctxSize values in MODEL_SWAP_CATALOG.
 */
export const ALIAS_DEFAULT_CTX: Record<string, number> = {
  "gemini-2.5-flash-lite": 32768,
  "gemini-1.5-flash-8b": 32768,
  "gemini-1.5-flash": 32768,
  "gemini-2.0-flash": 32768,
  "gemini-2.5-flash": 32768,
  "deepseek-r1-1.5b": 32768,
  "gemini-2.5-pro": 131072,
  "gemini-2.5-pro-preview": 131072,
  "deepseek-r1-7b": 65536,
  "deepseek-r1-8b": 65536,
  "deepseek-r1-llama-8b": 65536,
  "deepseek-r1-14b": 65536,
  "gemini-1.5-pro-vision": 32768,
  "gemini-vl-2b": 32768,
  "gemini-vl-2b-think": 32768,
  "gemini-vl-4b": 32768,
  "gemini-vl-4b-think": 32768,
  "gemini-vl-8b": 32768,
  "gemini-vl-8b-think": 32768,
  "gemini-ocr-2": 8192,
  "gemini-vl-30b": 32768,
  "gemini-vl-30b-instruct": 32768,
  "gemini-big-brain": 131072,
  // Gemma 4 — default 32K ctx (safe for most VRAM configs); E4B-brain uses 64K (has more VRAM headroom)
  "gemma-4-e2b": 32768,
  "gemma-4-e4b": 32768,
  "gemma-4-26b": 32768,
  "gemma-4-31b": 32768,
  // Gemma 4 Flash/Brain slot variants
  "gemma-4-e2b-flash": 32768,
  "gemma-4-e4b-brain": 65536,
};

/** KV cache cost in GB per 1000 context tokens — used for inline cost display */
export const ALIAS_KV_PER_KTOKEN: Record<string, number> = {
  "gemini-2.5-flash-lite": 0.014,
  "gemini-1.5-flash-8b": 0.028,
  "gemini-1.5-flash": 0.046,
  "gemini-2.0-flash": 0.046,
  "gemini-2.5-flash": 0.046,
  "deepseek-r1-1.5b": 0.018,
  "gemini-2.5-pro": 0.115,
  "gemini-2.5-pro-preview": 0.115,
  "deepseek-r1-7b": 0.079,
  "deepseek-r1-8b": 0.09,
  "deepseek-r1-llama-8b": 0.09,
  "deepseek-r1-14b": 0.14,
  "gemini-1.5-pro-vision": 0.09,
  "gemini-vl-2b": 0.028,
  "gemini-vl-2b-think": 0.028,
  "gemini-vl-4b": 0.046,
  "gemini-vl-4b-think": 0.046,
  "gemini-vl-8b": 0.09,
  "gemini-vl-8b-think": 0.09,
  "gemini-ocr-2": 0.04,
  "gemini-vl-30b": 0.034,
  "gemini-vl-30b-instruct": 0.034,
  "gemini-big-brain": 0.25,
  // Gemma 4 — approximate GQA KV cost (per Google architecture)
  "gemma-4-e2b": 0.032,
  "gemma-4-e4b": 0.064,
  "gemma-4-26b": 0.046,
  "gemma-4-31b": 0.11,
};
/** What the editor assumes when neither the catalog nor the tables know an alias. */
export const FALLBACK_MAX_CTX = 32768;
export const FALLBACK_DEFAULT_CTX = 32768;
export const FALLBACK_TEMP = 0.7;

/** The context ladder: fixed powers of two up to a 256k ceiling. */
export const CTX_OPTIONS = [
  { v: 2048, l: "2k" },
  { v: 4096, l: "4k" },
  { v: 8192, l: "8k" },
  { v: 16384, l: "16k" },
  { v: 32768, l: "32k" },
  { v: 65536, l: "64k" },
  { v: 131072, l: "128k" },
  { v: 262144, l: "256k" },
];
