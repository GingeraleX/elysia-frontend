/**
 * Client for /api/custom/model-library — the backend's proxy to the
 * model-catalog service running next to the weights on the inference box.
 *
 * Two audiences:
 *   - OWNER (/admin models): the full catalog, start/evict downloads.
 *   - Tenant admin (Settings → Models): the downloaded subset only, so a
 *     dropdown can never point at a model that isn't on the machine.
 *
 * The path is deliberately NOT /api/custom/model-catalog: that one already
 * serves the static swap catalog (aliases, ctx sizes, VRAM) and is unauthenticated.
 */
import { api } from "@/lib/eden";
import { isRecord } from "@/lib/queries/eden";
import { authHeaders } from "@/app/lib/auth-headers";
import { list, num, str, strArray } from "@/lib/queries/narrow";

export interface LibraryModel {
  key: string;
  /** "text" | "vision" | "snapshot" — drives the badge in the UI. */
  kind: string;
  label: string;
  alias: string;
  repo: string;
  files: string[];
  vram: string;
  runtime: string;
  solo?: boolean;
  present: boolean;
  bytes_present: number;
  bytes_expected: number;
  state: "idle" | "running" | "done" | "failed";
  pct: number;
  started?: number | null;
  finished?: number | null;
  error?: string;
}

/** One library row, decoded so a renamed field cannot blank the model list. */
function asLibraryModel(value: unknown): LibraryModel | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const key = str(row.key);
  if (!key) return null;
  const state = row.state;
  return {
    key,
    kind: str(row.kind),
    label: str(row.label),
    alias: str(row.alias),
    repo: str(row.repo),
    files: strArray(row.files),
    vram: str(row.vram),
    runtime: str(row.runtime),
    solo: typeof row.solo === "boolean" ? row.solo : undefined,
    present: row.present === true,
    bytes_present: num(row.bytes_present),
    bytes_expected: num(row.bytes_expected),
    state: state === "running" || state === "done" || state === "failed" ? state : "idle",
    pct: num(row.pct),
    started: typeof row.started === "number" ? row.started : null,
    finished: typeof row.finished === "number" ? row.finished : null,
    ...(typeof row.error === "string" ? { error: row.error } : {}),
  };
}

export interface LibraryPayload {
  success: boolean;
  scope?: "all" | "downloaded";
  model_dir?: string;
  /** Key of the model currently downloading, "" when idle. */
  downloading?: string;
  count?: number;
  models: LibraryModel[];
  error?: string;
}

export interface LibraryActionResult {
  success: boolean;
  message?: string;
  error?: string;
}

// The proxy verifies the Bearer JWT against the fresh DB row — the login token
// is the only credential it accepts.
export async function getModelLibrary(
  all: boolean = false
): Promise<LibraryPayload> {
  try {
    const { data, error } = await api.api.custom["model-library"].get({
      headers: authHeaders(),
      ...(all ? { query: { all: "1" } } : {}),
    });
    const body: Record<string, unknown> = isRecord(data)
      ? (data as Record<string, unknown>)
      : {};
    if (error || body.success !== true) {
      return {
        success: false,
        models: [],
        error:
          typeof body.error === "string"
            ? body.error
            : error
              ? `HTTP ${(error as { status?: number }).status ?? "network"}`
              : "Library unavailable",
      };
    }
    return {
      success: true,
      scope: body.scope === "all" ? "all" : body.scope === "downloaded" ? "downloaded" : undefined,
      model_dir: typeof body.model_dir === "string" ? body.model_dir : undefined,
      downloading: typeof body.downloading === "string" ? body.downloading : undefined,
      count: typeof body.count === "number" ? body.count : undefined,
      models: list(body.models, asLibraryModel),
      ...(typeof body.error === "string" ? { error: body.error } : {}),
    };
  } catch (error) {
    return {
      success: false,
      models: [],
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function startModelDownload(
  key: string
): Promise<LibraryActionResult> {
  try {
    const { data } = await api.api.custom["model-library"]({ key }).download.post(
      {},
      { headers: authHeaders() },
    );
    const body: Record<string, unknown> = isRecord(data)
      ? (data as Record<string, unknown>)
      : {};
    return {
      success: body.success === true,
      message: typeof body.message === "string" ? body.message : undefined,
      error: typeof body.error === "string" ? body.error : undefined,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function evictModel(key: string): Promise<LibraryActionResult> {
  try {
    const { data } = await api.api.custom["model-library"]({ key }).delete({
      headers: authHeaders(),
    });
    const body: Record<string, unknown> = isRecord(data)
      ? (data as Record<string, unknown>)
      : {};
    return {
      success: body.success === true,
      message: typeof body.message === "string" ? body.message : undefined,
      error: typeof body.error === "string" ? body.error : undefined,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/** 12.4 GB / 1.2 GB — one decimal above a gigabyte, whole megabytes below. */
export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "—";
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;
}
