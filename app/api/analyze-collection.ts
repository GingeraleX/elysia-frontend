import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";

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

export async function analyzeCollection(
  tenant_id: string,
  collection_name: string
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
    return data as unknown as AnalyzeCollectionResult;
  } catch (error) {
    console.error("[analyzeCollection] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  } finally {
    if (process.env.NODE_ENV === "development") {
      console.log(
        `[analyzeCollection] took ${(performance.now() - startTime).toFixed(2)}ms`
      );
    }
  }
}
