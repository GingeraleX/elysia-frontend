"use client";

import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/eden";
import { authHeaders } from "@/app/lib/auth-headers";
import { asApiError, isRecord } from "./eden";
import type { CollectionDataPayload } from "@/app/types/payloads";
import type { Filter } from "@/app/types/objects";
import { list, mapOf, rec } from "./narrow";

export interface CollectionDataRequest {
  userId: string;
  collectionName: string;
  page: number;
  pageSize: number;
  sortOn: string | null;
  ascending: boolean;
  query: string;
  filters?: Filter[];
}

export const collectionKeys = {
  data: (request: CollectionDataRequest) =>
    [
      "collection-data",
      request.userId,
      request.collectionName,
      request.page,
      request.pageSize,
      request.sortOn,
      request.ascending,
      request.query,
    ] as const,
};

/** One page of a collection, through the typed route. */
export function collectionDataQuery(request: CollectionDataRequest) {
  return queryOptions({
    queryKey: collectionKeys.data(request),
    queryFn: async (): Promise<CollectionDataPayload> => {
      const { data, error } = await api
        .collections({ user_id: request.userId })
        .view({ collection_name: request.collectionName })
        .post(
          {
            page_number: Math.max(request.page, 1),
            page_size: request.pageSize,
            sort_on: request.sortOn ?? "",
            ascending: request.ascending,
            query: request.query,
            filter_config: { type: "and", filters: request.filters ?? [] },
          },
          { headers: authHeaders() },
        );
      if (error) {
        return { properties: {}, items: [], error: asApiError(error).message };
      }
      if (!isRecord(data)) {
        return { properties: {}, items: [], error: "Malformed collection response" };
      }
      const body = rec(data);
      return {
        properties: mapOf(body.properties, (value) => (typeof value === "string" ? value : null)),
        items: list(body.items, (item) => (isRecord(item) ? item : null)),
        ...(typeof body.error === "string" ? { error: body.error } : {}),
      };
    },
    staleTime: 15_000,
  });
}
