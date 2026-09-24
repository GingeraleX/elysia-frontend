"use client";

/**
 * An isolated config session for ONE tenant the OWNER is inspecting.
 *
 * The Configuration editor reads everything it loads and saves from
 * `SessionContext`. This provider publishes that same context, but backed by
 * a second `useConfigActions` instance pinned to `targetUserId` instead of the
 * signed-in caller — so the editor mounts unchanged and every load, save,
 * create and delete lands in the inspected tenant's record.
 *
 * Isolation is the whole point. A separate hook instance means separate
 * `userConfig`/`configIDs`/flags state: editing another tenant never touches
 * the caller's own workspace. The two fetch triggers are no-ops and the
 * request budget is left alone (`applyRequestDeadline: false`), because both
 * are caller-global side-effects an inspector must not fire. The backend
 * already refuses to retune the running stack when an OWNER acts for another
 * tenant (`actingForOther`), so the save path is isolated end to end.
 *
 * Identity discovery is deliberately absent: the target is given by the URL,
 * not derived from localStorage, so there is no storage listener, no guest
 * branch and no interval here. The caller is an authenticated OWNER — the hub
 * gates Configuration to that role — so the guest ref stays false.
 *
 * Mount it with `key={targetUserId}` so switching tenants remounts a fresh
 * session rather than reusing the previous tenant's loaded state.
 */
import { useRef, type ReactNode } from "react";
import { SessionContext, sessionContextDefaults } from "./context";
import { InspectorContext } from "./inspector-context";
import { useConfigActions } from "./use-config-actions";

export function TenantConfigProvider({
  targetUserId,
  targetTenantId,
  children,
}: {
  targetUserId: string;
  /** The target's tenant, once the account list resolves it; null until then. */
  targetTenantId: string | null;
  children: ReactNode;
}) {
  const isGuestModeRef = useRef(false);
  const initializedRef = useRef(false);

  const actions = useConfigActions({
    userId: targetUserId,
    isGuestModeRef,
    initializedRef,
    triggerFetchCollection: () => {},
    triggerFetchConversation: () => {},
    applyRequestDeadline: false,
  });

  const value = {
    ...sessionContextDefaults,
    id: targetUserId,
    userConfig: actions.userConfig,
    savingConfig: actions.savingConfig,
    fetchCurrentConfig: actions.fetchCurrentConfig,
    configIDs: actions.configIDs,
    updateConfig: actions.updateConfig,
    handleCreateConfig: actions.handleCreateConfig,
    getConfigIDs: actions.getConfigIDs,
    handleLoadConfig: actions.handleLoadConfig,
    handleDeleteConfig: actions.handleDeleteConfig,
    loadingConfig: actions.loadingConfig,
    loadingConfigs: actions.loadingConfigs,
    correctSettings: actions.correctSettings,
    initialized: initializedRef.current,
    updateUnsavedChanges: actions.updateUnsavedChanges,
    unsavedChanges: actions.unsavedChanges,
  };

  return (
    <InspectorContext.Provider value={{ targetUserId, targetTenantId }}>
      <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
    </InspectorContext.Provider>
  );
}
