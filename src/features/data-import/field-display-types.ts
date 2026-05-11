/**
 * Pure heuristic: detect a display type for each field from its name and
 * its sampled values.
 *
 * Extracted from `data-import-hub.tsx` so the wizard component reads as a
 * wizard. The function is deliberately side-effect free: given the field
 * list and the sample rows, its answer is entirely determined by the input,
 * which lets `field-display-types.test.ts` pin behaviour without React,
 * without Eden, and without the file preview pipeline.
 *
 * Two copies of this heuristic exist in the codebase (this one and
 * `backend/src/presentation/routes/collections-import/field-display-types.ts`),
 * and their keyword sets have drifted. Reconciling them into a shared
 * contract is a separate checkpoint — the wire contract that would let the
 * client ship the backend's answers instead of re-deriving them does not
 * exist yet. Until then this file is authoritative for what the mapping
 * step renders, and the backend is authoritative for what gets persisted.
 */

export const DISPLAY_TYPES = [
  { value: "text", label: "Text" },
  { value: "image", label: "Image" },
  { value: "table", label: "Table" },
  { value: "chart_bar", label: "Chart — Bar" },
  { value: "chart_line", label: "Chart — Line" },
  { value: "chart_scatter", label: "Chart — Scatter" },
  { value: "entity", label: "Entity" },
  { value: "document", label: "Document" },
  { value: "product", label: "Product" },
  { value: "person", label: "Person" },
  { value: "event", label: "Event" },
  { value: "link", label: "Link" },
] as const;

export type FieldDisplayType = (typeof DISPLAY_TYPES)[number]["value"];

/** Name-keyword sets, in the priority order the detector walks them. */
const IMAGE_WORDS = [
  "image",
  "img",
  "photo",
  "picture",
  "thumbnail",
  "avatar",
  "banner",
  "cover",
  "portrait",
] as const;

const LINK_WORDS = ["url", "href", "link", "website", "webpage", "source", "uri"] as const;

const PERSON_WORDS = [
  "email",
  "phone",
  "mobile",
  "tel",
  "contact",
  "person",
  "user",
  "customer",
  "client",
  "employee",
  "staff",
  "member",
] as const;

const EVENT_WORDS = [
  "date",
  "time",
  "timestamp",
  "start",
  "end",
  "deadline",
  "schedule",
  "due",
] as const;

const PRODUCT_WORDS = [
  "price",
  "cost",
  "amount",
  "euro",
  "usd",
  "gbp",
  "currency",
  "revenue",
  "salary",
  "budget",
  "product",
  "item",
  "sku",
] as const;

const DOCUMENT_WORDS = [
  "document",
  "doc",
  "file",
  "attachment",
  "pdf",
  "article",
  "wiki",
  "page",
  "chapter",
  "section",
  "report",
] as const;

const NUMERIC_WORDS = [
  "count",
  "qty",
  "quantity",
  "score",
  "rating",
  "rank",
  "num",
  "number",
  "percentage",
  "percent",
  "avg",
  "average",
  "sum",
  "total",
  "volume",
] as const;

/**
 * Returns a `{ field: displayType }` map for every name in `fields`.
 *
 * Precedence (each arm short-circuits the next):
 *   1. name-keyword match, walked in a fixed order — image, link, person,
 *      event, product, document, numeric;
 *   2. exact-name special cases `created_at` and `updated_at`, which fall
 *      under event even though neither word is in EVENT_WORDS; the guard
 *      compares the JOINED segments (underscore separator) so a CSV header
 *      spelled "created-at" or "created at" hits the same arm — the
 *      raw-name comparison silently dropped those spellings until this
 *      checkpoint, matching what the backend's copy of this heuristic
 *      already does;
 *   3. sample-value sniffing — every sample numeric, or the first ten
 *      contain a `.png`/`.jpg`/etc URL, or any sample is an http URL;
 *   4. anything that survives the above is `text`.
 *
 * The upper-case separator split is deliberate: "Image_URL" and "image-url"
 * and "image url" all reduce to the same segment list, because the wizard
 * receives headers from CSV, XLSX and PDF extraction alike.
 */
export function detectFieldDisplayTypes(
  fields: readonly string[],
  sampleRecords: readonly Record<string, unknown>[],
): Record<string, FieldDisplayType> {
  const result: Record<string, FieldDisplayType> = {};
  for (const field of fields) {
    const lower = field.toLowerCase();
    const segments = lower.split(/[_\-\s.]+/).filter(Boolean);
    const hasSeg = (keywords: readonly string[]) => segments.some((s) => keywords.includes(s));
    // The same joined form, so the two names that are only special as a pair
    // (`created_at` is a date, `created_by` is a person) match whatever
    // separator the header used. Mirrors the backend copy at
    // `presentation/routes/collections-import/field-display-types.ts`.
    const joined = segments.join("_");
    const samples = sampleRecords
      .map((r) => String(r[field] ?? ""))
      .filter(Boolean)
      .slice(0, 10);

    if (hasSeg(IMAGE_WORDS)) {
      result[field] = "image";
      continue;
    }
    if (hasSeg(LINK_WORDS)) {
      result[field] = "link";
      continue;
    }
    if (hasSeg(PERSON_WORDS)) {
      result[field] = "person";
      continue;
    }
    if (hasSeg(EVENT_WORDS) || joined === "created_at" || joined === "updated_at") {
      result[field] = "event";
      continue;
    }
    if (hasSeg(PRODUCT_WORDS)) {
      result[field] = "product";
      continue;
    }
    if (hasSeg(DOCUMENT_WORDS)) {
      result[field] = "document";
      continue;
    }
    if (hasSeg(NUMERIC_WORDS)) {
      result[field] = "chart_bar";
      continue;
    }
    const allNumeric = samples.length > 0 && samples.every((v) => !isNaN(Number(v)));
    if (allNumeric) {
      result[field] = "chart_bar";
      continue;
    }
    if (samples.some((v) => /^https?:\/\/.+\.(png|jpe?g|gif|webp|svg)/i.test(v))) {
      result[field] = "image";
      continue;
    }
    if (samples.some((v) => /^https?:\/\//i.test(v))) {
      result[field] = "link";
      continue;
    }
    result[field] = "text";
  }
  return result;
}
