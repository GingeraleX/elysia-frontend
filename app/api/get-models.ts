import { ModelsPayload } from "@/app/types/payloads";
import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";

export async function getModels(): Promise<ModelsPayload> {
  const { data, error } = await api.user.config.models.get();
  if (error) return { models: {}, error: asApiError(error).message };
  if (!isRecord(data)) return { models: {}, error: "Malformed model list" };
  return data as unknown as ModelsPayload;
}
