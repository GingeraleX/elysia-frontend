import { api } from "@/lib/eden";
import { resolveApiUrl } from "@/lib/api-base";
import { edenMessage, isRecord } from "@/lib/queries/eden";
import { authHeaders } from "@/lib/auth-headers";

/**
 * Download the original source file that was ingested.
 * Falls back to downloading the extracted records as JSON if the original
 * file is not available (e.g. imported before file-saving was enabled).
 *
 * Why the first call is a raw `fetch` and not Eden: Eden's treaty consumes every
 * response body while parsing it — `JSON.parse(await res.text())` for JSON,
 * `await res.arrayBuffer()` for `application/octet-stream`, and `await res.text()`
 * for anything else — so the `response` it hands back after that has no body left,
 * and `blob()` throws "body already used". A file download needs the raw bytes and
 * a `URL.createObjectURL`, which only an unconsumed `Response` provides. The route
 * serves whatever type the uploaded file had, so it cannot be pinned to the one
 * content type Eden buffers.
 */
export async function downloadFileRecords(
  collectionName: string,
  sourceFilename: string,
  tenantId?: string,
): Promise<void> {
  // Try original file first
  const dlParams = new URLSearchParams({
    collection_name: collectionName,
    source_filename: sourceFilename,
  });
  if (tenantId) dlParams.set("tenant_id", tenantId);

  const dlRes = await fetch(resolveApiUrl(`/api/files/download?${dlParams}`), {
    headers: authHeaders(),
  });
  if (dlRes.ok) {
    const blob = await dlRes.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = sourceFilename;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  // Fall back: download extracted records as JSON. This one *is* JSON, so Eden can
  // type it — the route answers an object on success and a `Response` only for a
  // missing query, which arrives as an Eden error rather than data.
  const { data, error } = await api.api.files.records.get({
    query: { collection_name: collectionName, source_filename: sourceFilename },
    headers: authHeaders(),
  });
  if (error) {
    throw new Error(edenMessage(error) || "Download failed");
  }
  if (!isRecord(data)) {
    throw new Error("Download failed: malformed response");
  }

  const blob = new Blob([JSON.stringify(data.records, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${sourceFilename.replace(/\.[^.]+$/, "")}_records.json`;
  a.click();
  URL.revokeObjectURL(url);
}
