"use client";

/**
 * The identity an OWNER is inspecting, or null on the caller's own workspace.
 *
 * The Configuration editor mounts the same panels whether it is editing the
 * caller's stack or another tenancy's. Those panels read this context to learn
 * whose record they are editing: with a target they name it (`?user_id=` for
 * ERP/deployment/mode, `?tenant_id=` for presets); without one they fall back to
 * the signed-in caller, exactly as before. Keeping the target here rather than
 * in props lets the panels stay prop-less — the editor's composition is pinned
 * by stack-composition.test.ts.
 *
 * `targetTenantId` is null until the account list resolves it. A panel that
 * needs a tenant (presets, ERP user assignment) must wait for it rather than
 * fall back to the caller's tenant, which would mislabel the caller's data as
 * the target's.
 */
import { createContext, useContext } from "react";

export interface InspectorTarget {
  targetUserId: string;
  targetTenantId: string | null;
}

export const InspectorContext = createContext<InspectorTarget | null>(null);

export function useInspector(): InspectorTarget | null {
  return useContext(InspectorContext);
}
