import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { list, mapOf, rec, str } from "@/lib/queries/narrow";

/** Shape returned by the LLM-powered /api/import/analyze in collections.ts */
export interface AnalyzeCollectionResult {
  success: boolean;
  error: string;
  // New LLM-powered fields (collections.ts route)
  upload_id?: string | null;
  collection_name?: string;
  record_count?: number;
  field_count?: number;
  fields?: string[];
  field_display_types?: Record<string, string>;
  summary?: string;
  field_metadata?: Array<{
    name: string;
    inferred_type?: string;
    unique_count?: number;
    null_count?: number;
    top_values?: Array<{ value: string; count: number }>;
    description?: string;
  }>;
  sample_records?: unknown[];
  // Legacy shallow shape (kept for backwards compat)
  analysis?: {
    collection_name: string;
    record_count: number;
    sample_size: number;
    fields: Array<{ name: string; dataType: string[]; description: string }>;

    sample_records: unknown[];
    statistics: {
      has_vector_field: boolean;
      field_count: number;
      sample_data_available: boolean;
    };
  };
}

/** One analysed field, as the review table renders it. */
type FieldMetadata = NonNullable<AnalyzeCollectionResult["field_metadata"]>[number];

function asFieldMetadata(value: unknown): FieldMetadata | null {
  if (!isRecord(value)) return null;
  return {
    name: str(value.name),
    ...(typeof value.inferred_type === "string" ? { inferred_type: value.inferred_type } : {}),
    ...(typeof value.unique_count === "number" ? { unique_count: value.unique_count } : {}),
    ...(typeof value.null_count === "number" ? { null_count: value.null_count } : {}),
    ...(Array.isArray(value.top_values)
      ? {
          top_values: list(value.top_values, (entry) =>
            isRecord(entry) && typeof entry.value === "string" && typeof entry.count === "number"
              ? { value: entry.value, count: entry.count }
              : null,
          ),
        }
      : {}),
    ...(typeof value.description === "string" ? { description: value.description } : {}),
  };
}

export async function analyzeCollection(
  tenant_id: string,
  collection_name: string,
): Promise<AnalyzeCollectionResult> {
  const startTime = performance.now();

  try {
    const { data, error } = await api.api.import.analyze.post({
      tenant_id,
      collection_name,
    });
    if (error) {
      return { success: false, error: asApiError(error).message };
    }
    if (!isRecord(data)) {
      return { success: false, error: "Malformed analysis response" };
    }
    const body = rec(data);
    const uploadId = typeof body.upload_id === "string" ? body.upload_id : null;
    return {
      success: body.success === true,
      error: typeof body.error === "string" ? body.error : "",
      ...(uploadId !== null ? { upload_id: uploadId } : {}),
      ...(typeof body.collection_name === "string"
        ? { collection_name: body.collection_name }
        : {}),
      ...(typeof body.record_count === "number" ? { record_count: body.record_count } : {}),
      ...(typeof body.field_count === "number" ? { field_count: body.field_count } : {}),
      ...(Array.isArray(body.fields)
        ? { fields: body.fields.filter((field): field is string => typeof field === "string") }
        : {}),
      ...(isRecord(body.field_display_types)
        ? {
            field_display_types: mapOf(body.field_display_types, (type) =>
              typeof type === "string" ? type : null,
            ),
          }
        : {}),
      ...(typeof body.summary === "string" ? { summary: body.summary } : {}),
      ...(Array.isArray(body.field_metadata)
        ? { field_metadata: list(body.field_metadata, asFieldMetadata) }
        : {}),
      ...(Array.isArray(body.sample_records) ? { sample_records: body.sample_records } : {}),
    };
  } catch (error) {
    console.error("[analyzeCollection] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  } finally {
    if (process.env.NODE_ENV === "development") {
      console.log(`[analyzeCollection] took ${(performance.now() - startTime).toFixed(2)}ms`);
    }
  }
}
