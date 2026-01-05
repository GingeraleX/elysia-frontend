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
import { host } from "@/app/components/host";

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
function authHeaders(): HeadersInit {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function getModelLibrary(
  all: boolean = false
): Promise<LibraryPayload> {
  try {
    const response = await fetch(
      `${host}/api/custom/model-library${all ? "?all=1" : ""}`,
      { headers: authHeaders() }
    );
    const data = await response.json();
    if (!response.ok || !data.success) {
      return {
        success: false,
        models: [],
        error: data.error ?? `HTTP ${response.status}`,
      };
    }
    return data;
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
    const response = await fetch(
      `${host}/api/custom/model-library/${encodeURIComponent(key)}/download`,
      { method: "POST", headers: authHeaders() }
    );
    const data = await response.json();
    return {
      success: !!data.success,
      message: data.message,
      error: data.error,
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
    const response = await fetch(
      `${host}/api/custom/model-library/${encodeURIComponent(key)}`,
      { method: "DELETE", headers: authHeaders() }
    );
    const data = await response.json();
    return {
      success: !!data.success,
      message: data.message,
      error: data.error,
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
