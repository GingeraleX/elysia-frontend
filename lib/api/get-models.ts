import { ModelsPayload } from "@/app/types/payloads";
import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { asModelProviders } from "@/lib/queries/config";
import { rec } from "@/lib/queries/narrow";

export async function getModels(): Promise<ModelsPayload> {
  const { data, error } = await api.user.config.models.get();
  if (error) return { models: {}, error: asApiError(error).message };
  if (!isRecord(data)) return { models: {}, error: "Malformed model list" };
  const body = rec(data);
  return {
    models: asModelProviders(body.models),
    ...(typeof body.error === "string" ? { error: body.error } : {}),
  };
}
