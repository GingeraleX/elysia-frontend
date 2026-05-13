"use client";

/**
 * `SessionProvider` — assembles the identity, mode and config-action
 * hooks into the one value the app tree consumes.
 *
 * The provider used to hold every useState / useEffect / useCallback
 * inline; those all live in their own module now. What remains here
 * is the flag state (`showRateLimitDialog`, the two fetch-trigger
 * flags) that has no other home, the two one-line setters, and the
 * memoized value object. Nothing in this file decides anything —
 * `resolveUserId`, `deriveSidebarMode` and every `showXToast` call
 * site live behind a hook.
 *
 * The identity hook needs to reach the action hook's setters on the
 * guest-mode transition, but the action hook needs the identity's
 * `userId` and refs — a chicken-and-egg. Solved with a mutable
 * ref-of-callback: identity reads through `guestHandlersRef.current`
 * and the provider keeps it pointed at the real actions after every
 * render, so the effect runs against the current setters without a
 * second hook instance and without a re-render loop.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { SessionContext } from "./context";
import { useSessionIdentity } from "./use-session-identity";
import { useSidebarMode } from "./use-sidebar-mode";
import { useConfigActions } from "./use-config-actions";

export const SessionProvider = ({ children }: { children: React.ReactNode }) => {
  const [fetchCollectionFlag, setFetchCollectionFlag] = useState<boolean>(false);
  const [fetchConversationFlag, setFetchConversationFlag] = useState<boolean>(false);
  const triggerFetchCollection = useCallback(() => {
    setFetchCollectionFlag((prev) => !prev);
  }, []);
  const triggerFetchConversation = useCallback(() => {
    setFetchConversationFlag((prev) => !prev);
  }, []);

  const [showRateLimitDialog, setShowRateLimitDialog] = useState<boolean>(false);
  const enableRateLimitDialog = () => setShowRateLimitDialog(true);

  // A mutable ref pointing at the guest-mode handlers on the action
  // hook, which is not created yet at the moment identity mounts.
  // Reads happen inside an effect, so reassigning during render is
  // safe: by the time any listener fires the ref is up to date.
  const guestHandlersRef = useRef<{
    enter: () => void;
    exit: () => void;
  }>({ enter: () => {}, exit: () => {} });

  const identity = useSessionIdentity({
    onGuestEnter: () => guestHandlersRef.current.enter(),
    onGuestExit: () => guestHandlersRef.current.exit(),
  });

  const actions = useConfigActions({
    userId: identity.userId,
    isGuestModeRef: identity.isGuestModeRef,
    initializedRef: identity.initializedRef,
    triggerFetchCollection,
    triggerFetchConversation,
  });
  guestHandlersRef.current = {
    enter: actions.enterGuestMode,
    exit: actions.exitGuestMode,
  };

  const mode = useSidebarMode();

  const value = useMemo(
    () => ({
      mode,
      id: identity.userId || "",
      showRateLimitDialog,
      enableRateLimitDialog,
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
      fetchCollectionFlag,
      initialized: identity.initializedRef.current,
      triggerFetchCollection,
      triggerFetchConversation,
      fetchConversationFlag,
      updateUnsavedChanges: actions.updateUnsavedChanges,
      unsavedChanges: actions.unsavedChanges,
    }),
    [
      mode,
      identity.userId,
      identity.initializedRef,
      showRateLimitDialog,
      actions,
      fetchCollectionFlag,
      fetchConversationFlag,
      triggerFetchCollection,
      triggerFetchConversation,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};
