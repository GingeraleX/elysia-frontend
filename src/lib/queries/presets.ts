"use client";

import { useQuery } from "@tanstack/react-query";
import { listPresets, type PresetListResult } from "@/lib/api/presets";

export const presetKeys = {
  list: (tenantId?: string) => ["presets", tenantId ?? ""] as const,
};

/**
 * The presets this caller may pick.
 *
 * A guest is served the tenant default on purpose, so an empty list is a valid
 * answer, not an error. `retry: false` because a refused listing (401/403) will
 * stay refused and the picker simply hides itself.
 */
export function usePresets(tenantId?: string) {
  return useQuery<PresetListResult>({
    queryKey: presetKeys.list(tenantId),
    queryFn: () => listPresets(tenantId),
    retry: false,
    staleTime: 30_000,
  });
}
