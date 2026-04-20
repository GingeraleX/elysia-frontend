/**
 * What the import page accepts, and the two conversions it needs to talk to the
 * backend: a filename → MIME type, and the app's base URL → the socket URL.
 *
 * The MIME table exists because `File.type` is empty for several extensions the
 * page advertises — `.md` and `.docx` most commonly — and the backend picks its
 * preprocessor by MIME. A file that arrives as `application/octet-stream` is
 * treated as unknown and rejected, so guessing by extension is not cosmetic.
 */

/** The `accept` attribute of the file input. Keep in step with ACCEPT_LABEL. */
export const ACCEPTED = ".pdf,.docx,.txt,.md,.csv,.xlsx,.jpg,.jpeg,.png";

/** The human-readable mirror of ACCEPTED, shown under the drop zone. */
export const ACCEPT_LABEL = "PDF · DOCX · TXT · MD · CSV · XLSX · JPG · PNG";

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  csv: "text/csv",
  txt: "text/plain",
  md: "text/markdown",
  json: "application/json",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

/** What an unrecognised extension becomes — the backend rejects this type. */
export const UNKNOWN_MIME = "application/octet-stream";

/**
 * The MIME type implied by a filename, for when `File.type` is empty.
 *
 * The extension is lower-cased first, so `REPORT.PDF` resolves like `report.pdf`.
 * A name with no dot keeps its whole self as the "extension" and misses the
 * table, which is the same answer as an unknown extension.
 */
export function guessMimeFromExtension(filename: string): string {
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  return MIME_BY_EXTENSION[ext] ?? UNKNOWN_MIME;
}

/**
 * The websocket endpoint for a collection run, derived from the app's base URL.
 *
 * `http` → `ws` and `https` → `wss` fall out of the same replacement, which is
 * why it is one rule rather than a branch.
 */
export function wsUrl(host: string): string {
  return `${host.replace(/^http/, "ws")}/ws/process_collection`;
}

/** The endpoint the page used before it was a function — kept for SSR renders. */
export const SSR_WS_URL = "ws://localhost:3000/ws/process_collection";
