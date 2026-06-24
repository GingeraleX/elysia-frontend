import { api } from "@/lib/eden";
import { asApiError, edenDelete, isRecord } from "@/lib/queries/eden";

export interface DeleteFileRecordsResult {
  success: boolean;
  deleted_count: number;
  error?: string;
}

/**
 * Delete all Weaviate records for a specific source file within a collection.
 * Also updates the Collection metadata_json to remove the file entry.
 */
export async function deleteFileRecords(
  collectionName: string,
  sourceFilename: string,
): Promise<DeleteFileRecordsResult> {
  const { data, error } = await edenDelete(api.api.files.records, {
    query: { collection_name: collectionName, source_filename: sourceFilename },
  });
  const body: Record<string, unknown> = isRecord(data) ? (data as Record<string, unknown>) : {};
  if (error) {
    return {
      success: false,
      deleted_count: 0,
      error: typeof body.error === "string" ? body.error : asApiError(error).message,
    };
  }
  return {
    success: true,
    deleted_count: typeof body.deleted_count === "number" ? body.deleted_count : 0,
  };
}
