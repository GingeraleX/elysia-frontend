/**
 * display-blocks.ts — reading display fences out of the answer the model streams.
 *
 * The model ends its answer with a fenced ```…_payload``` block that chooses how
 * the records are shown. This module turns that text into three things:
 *
 *  - `cleanText`: the answer with every display fence removed, safe to render as
 *    markdown.
 *  - `payloads`: the complete blocks, parsed into the same ResultPayload a result
 *    frame carries, so the inline answer and a frame render the identical card.
 *  - `pending`: the block still being typed. Its closing fence has not arrived,
 *    so it cannot be parsed yet — but leaving the half-written JSON in the text
 *    renders one unbroken line that pushes the whole conversation off the right
 *    edge. It is lifted out here and reported with the display type it is
 *    becoming, so the caller can show a placeholder shaped like what is coming.
 *
 * Pure string work: no React, no DOM. The component that consumes this lives in
 * text-display.tsx.
 */

import type { ResultPayload } from "@/domain/chat";
import type { BarPayload, ScatterOrLinePayload } from "@/domain/displays";

/** Every payload type the inline answer can render. */
const DISPLAY_TYPE_LIST = [
  "table",
  "mapped",
  "generic",
  "document",
  "ticket",
  "product",
  "ecommerce",
  "aggregation",
  "bar_chart",
  "histogram_chart",
  "scatter_or_line_chart",
  "conversation",
  "message",
] as const;

export type DisplayType = (typeof DISPLAY_TYPE_LIST)[number];

const DISPLAY_TYPES: ReadonlySet<string> = new Set(DISPLAY_TYPE_LIST);

/** A display still being streamed. `type` is null until it can be read. */
export interface PendingDisplay {
  type: DisplayType | null;
}

export interface ExtractedBlocks {
  cleanText: string;
  payloads: ResultPayload[];
  pending: PendingDisplay[];
}

const PAYLOAD_SUFFIX = "_payload";

/** One `series` entry of a streamed ```chart_payload``` scatter/line block. */
interface ChartSeriesEntry {
  label: string;
  kind: string;
  x?: (number | string)[];
  y?: (number | string)[];
}

/** The loose shape of a streamed ```chart_payload``` body before it is parsed. */
interface RawChartPayload {
  type?: string;
  title?: string;
  description?: string;
  x_axis_label?: string;
  y_axis_label?: string;
  x_labels?: BarPayload["data"]["x_labels"];
  y_values?: BarPayload["data"]["y_values"];
  series?: ChartSeriesEntry[];
}

/** Narrow parsed JSON to a plain object, or null for arrays, scalars and null. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** The display type a `…_payload` fence tag names, if its prefix is one. */
function tagDisplayType(tag: string): DisplayType | null {
  if (!tag.endsWith(PAYLOAD_SUFFIX)) return null;
  const prefix = tag.slice(0, -PAYLOAD_SUFFIX.length);
  return DISPLAY_TYPES.has(prefix) ? (prefix as DisplayType) : null;
}

/** Read a known display type out of a partial JSON body, if it has arrived. */
function readBodyType(body: string): DisplayType | null {
  const match = /"type"\s*:\s*"([a-z_]+)"/.exec(body);
  const type = match?.[1];
  return type !== undefined && DISPLAY_TYPES.has(type) ? (type as DisplayType) : null;
}

/** The one place parsed JSON becomes a ResultPayload; `objects` stays a union. */
function toResultPayload(
  type: DisplayType,
  objects: unknown[],
  metadata: unknown = null,
  code: unknown = null,
): ResultPayload {
  return { type, objects, metadata, code } as ResultPayload;
}

/** Re-wrap a body that was not a display payload as a plain ```json block. */
function jsonCodeBlock(jsonStr: string): string {
  return `\`\`\`json\n${jsonStr}\n\`\`\``;
}

/**
 * A `{ type, objects[] }` body becomes a display payload. `fallbackType` is the
 * tag-named type used when the body omits `type` (```ecommerce_payload```).
 */
function parseDisplayPayload(
  record: Record<string, unknown>,
  fallbackType: DisplayType | null,
): ResultPayload | null {
  const type = record.type ?? fallbackType;
  if (typeof type !== "string" || !DISPLAY_TYPES.has(type) || !Array.isArray(record.objects)) {
    return null;
  }
  return toResultPayload(
    type as DisplayType,
    record.objects,
    record.metadata ?? null,
    record.code ?? null,
  );
}

/**
 * A ```chart_payload``` body: a bar chart (x_labels/y_values) or a scatter/line
 * chart (series). Anything else falls back to the plain display-payload shape.
 */
function parseChartPayload(record: Record<string, unknown>): ResultPayload | null {
  const chart = record as RawChartPayload;

  if (chart.type === "bar_chart" && chart.x_labels && chart.y_values) {
    const bar: BarPayload = {
      title: chart.title ?? "",
      description: chart.description ?? "",
      x_axis_label: chart.x_axis_label ?? "",
      y_axis_label: chart.y_axis_label ?? "",
      data: { x_labels: chart.x_labels, y_values: chart.y_values },
    };
    return toResultPayload("bar_chart", [bar]);
  }

  if (chart.type === "scatter_or_line_chart" && chart.series) {
    const scatter: ScatterOrLinePayload = {
      title: chart.title ?? "",
      description: chart.description ?? "",
      x_axis_label: chart.x_axis_label ?? "",
      y_axis_label: chart.y_axis_label ?? "",
      data: {
        x_axis: [],
        y_axis: chart.series.map((s) => ({
          label: s.label,
          kind: s.kind as "scatter" | "line",
          data_points: (s.y ?? []).map((v, i) => ({
            value: v,
            label: s.x ? String(s.x[i]) : null,
          })),
        })),
        normalize_y_axis: false,
      },
    };
    return toResultPayload("scatter_or_line_chart", [scatter]);
  }

  return parseDisplayPayload(record, null);
}

/** Parse a fence body as JSON and run `parse`, or null when it is not an object. */
function parseFence(
  jsonStr: string,
  parse: (record: Record<string, unknown>) => ResultPayload | null,
): ResultPayload | null {
  try {
    const record = asRecord(JSON.parse(jsonStr.trim()));
    return record ? parse(record) : null;
  } catch {
    return null;
  }
}

/**
 * Decide whether an unclosed fence is a display being streamed, and its type.
 *
 * A `…_payload` tag is always display intent: the type comes from the tag prefix
 * when it names one (```ecommerce_payload```), otherwise from the body. A plain
 * ``` or ```json fence is only hijacked when its body already opens like a known
 * display payload — otherwise it is genuine code the reader asked to see.
 */
function classifyOpenFence(tag: string, body: string): PendingDisplay | null {
  if (tag.endsWith(PAYLOAD_SUFFIX)) {
    return { type: tagDisplayType(tag) ?? readBodyType(body) };
  }
  if (tag === "" || tag === "json") {
    const type = readBodyType(body);
    if (type !== null && /^\s*\{/.test(body)) return { type };
  }
  return null;
}

/**
 * Lift a trailing unclosed display fence out of the text.
 *
 * Walks the lines tracking fence state so a complete code block earlier in the
 * answer is left intact. At most one fence can be unclosed, and it is the last;
 * if it is a display, everything from its opening line onward is removed and
 * reported as pending.
 */
function extractPendingDisplays(text: string): { cleanText: string; pending: PendingDisplay[] } {
  const lines = text.split("\n");
  let openStart = -1;
  let openTag = "";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (openStart === -1) {
      const opener = /^```([A-Za-z0-9_+-]*)[ \t]*$/.exec(line);
      if (opener) {
        openStart = i;
        openTag = opener[1] ?? "";
      }
    } else if (/^```[ \t]*$/.test(line)) {
      openStart = -1;
      openTag = "";
    }
  }

  if (openStart === -1) return { cleanText: text, pending: [] };

  const body = lines.slice(openStart + 1).join("\n");
  const display = classifyOpenFence(openTag, body);
  if (display === null) return { cleanText: text, pending: [] };

  return { cleanText: lines.slice(0, openStart).join("\n"), pending: [display] };
}

/**
 * Parse the complete display fences out of the answer, then lift out any block
 * still being streamed. See the module note for why the open block is removed
 * rather than left as code.
 */
export function extractDisplayBlocks(text: string): ExtractedBlocks {
  const payloads: ResultPayload[] = [];
  const collect = (payload: ResultPayload): string => {
    payloads.push(payload);
    return "";
  };

  // ── 1. ```display_payload``` and the type-named fences the model sometimes
  //       emits instead (```ecommerce_payload```, ```product_payload```, …).
  //       chart_payload is left for step 2, which knows its two shapes. ───────
  let cleanText = text.replace(
    /```([a-z_]+_payload)\s*\n([\s\S]*?)\n?\s*```/g,
    (match, tag: string, jsonStr: string) => {
      if (tag === "chart_payload") return match;
      const payload = parseFence(jsonStr, (record) =>
        parseDisplayPayload(record, tagDisplayType(tag)),
      );
      return payload ? collect(payload) : jsonCodeBlock(jsonStr);
    },
  );

  // ── 2. ```chart_payload … ``` ────────────────────────────────────────────
  cleanText = cleanText.replace(
    /```chart_payload\s*\n([\s\S]*?)\n?\s*```/g,
    (_, jsonStr: string) => {
      const payload = parseFence(jsonStr, parseChartPayload);
      return payload ? collect(payload) : jsonCodeBlock(jsonStr);
    },
  );

  // ── 3. Plain ```json or ``` blocks that look like display payloads ────────
  cleanText = cleanText.replace(
    /```(?:json)?\s*\n(\{[\s\S]*?})\s*\n```/g,
    (match, jsonStr: string) => {
      const payload = parseFence(jsonStr, (record) => parseDisplayPayload(record, null));
      return payload ? collect(payload) : match;
    },
  );

  const { cleanText: withoutPending, pending } = extractPendingDisplays(cleanText);
  return { cleanText: withoutPending.trim(), payloads, pending };
}
