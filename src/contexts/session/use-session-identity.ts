"use client";

/**
 * Identity listener: turns localStorage + the device fingerprint into
 * a `userId`, a `guestMode` ref and an `initialized` ref.
 *
 * The provider used to hold all three plus the storage-event listener
 * and the 2-second fallback interval inline; extracting the effect
 * means the guest-mode transition is one place a bug can live and
 * the pure priority ladder (`resolveUserId`) can be characterized
 * without a React renderer.
 *
 * The listener wires three localStorage keys (`auth_token`, `user_id`,
 * `guest_mode`) and a periodic re-check. The interval is deliberate:
 * a same-tab `localStorage.setItem` does NOT fire the `storage`
 * event, so an AuthContext that updates state directly would leave
 * this hook showing the previous identity forever otherwise.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useDeviceId } from "@/hooks/get-device-id";
import { resolveUserId } from "./resolve-user-id";

export interface SessionIdentity {
  /** The current id, or null while the effect has not resolved one. */
  readonly userId: string | null;
  /** Set by the effect when the caller is in guest mode. Read by every action hook. */
  readonly isGuestModeRef: React.RefObject<boolean>;
  /** Set by the action hook once `initUser` has run; the effect resets it on identity change. */
  readonly initializedRef: React.RefObject<boolean>;
  /** The device fingerprint, used for the guest config cache key. */
  readonly deviceId: string | null;
  /**
   * Called by the identity effect on entering guest mode so the action
   * hook can inject the static config without a state round-trip.
   */
  readonly onGuestEnter: (deviceId: string) => void;
  /** Called by the identity effect on leaving guest mode. */
  readonly onGuestExit: () => void;
}

export function useSessionIdentity(handlers: {
  onGuestEnter: (deviceId: string) => void;
  onGuestExit: () => void;
}): SessionIdentity {
  const deviceId = useDeviceId();
  const [userId, setUserId] = useState<string | null>(null);
  const previousUserIdRef = useRef<string | null>(null);
  const isGuestModeRef = useRef(false);
  const initializedRef = useRef(false);

  const { onGuestEnter, onGuestExit } = handlers;

  const checkAuthState = useCallback(() => {
    if (!deviceId) return;
    if (typeof window === "undefined") return;

    const token = window.localStorage.getItem("auth_token");
    const storedUserId = window.localStorage.getItem("user_id");
    const guestFlag = window.localStorage.getItem("guest_mode");
    const isAuth = !!token;
    const guestMode = !isAuth && guestFlag === "true";

    // A token that arrives while the guest flag is set is authoritative:
    // the caller signed in, so the guest cookie must go.
    if (isAuth && guestFlag === "true") {
      window.localStorage.removeItem("guest_mode");
    }

    if (guestMode && !isGuestModeRef.current) {
      isGuestModeRef.current = true;
      console.log("[SessionContext] Guest mode detected — using static config");
      onGuestEnter(deviceId);
      previousUserIdRef.current = deviceId;
      setUserId(deviceId);
      return;
    }
    if (!guestMode && isGuestModeRef.current) {
      isGuestModeRef.current = false;
      initializedRef.current = false;
      onGuestExit();
    }

    const actualId = resolveUserId({
      authToken: token,
      storedUserId,
      deviceId,
      guestMode: isGuestModeRef.current,
    });

    // Only update if the id actually changed; a re-render with the same
    // id would otherwise cascade another initUser through the effect.
    if (actualId !== previousUserIdRef.current) {
      previousUserIdRef.current = actualId;
      setUserId(actualId);
    }
  }, [deviceId, onGuestEnter, onGuestExit]);

  useEffect(() => {
    checkAuthState();

    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === "auth_token" || event.key === "user_id" || event.key === "guest_mode") {
        checkAuthState();
      }
    };
    window.addEventListener("storage", handleStorageChange);

    // Fallback for same-tab updates, which never fire the storage event.
    const interval = setInterval(checkAuthState, 2000);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      clearInterval(interval);
    };
  }, [checkAuthState]);

  // Reset initialization when the id changes (e.g. guest → registered);
  // a stale initialized flag would leave the new identity showing the
  // previous tenant's config until the page reloads.
  useEffect(() => {
    if (userId && !isGuestModeRef.current) {
      initializedRef.current = false;
    }
  }, [userId]);

  return {
    userId,
    isGuestModeRef,
    initializedRef,
    deviceId,
    onGuestEnter,
    onGuestExit,
  };
}
