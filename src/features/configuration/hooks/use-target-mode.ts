"use client";

/**
 * The processing mode of ONE inspected tenant, read and switched in isolation.
 *
 * The shared ModeContext is the caller's own mode — the sidebar toggle drives it
 * and every subscriber syncs to it. An inspector must not touch that: it reads
 * the target tenant's mode (`?user_id=`) and switches the target's, leaving the
 * caller's running mode and the shared context alone. Disabled (null target) on
 * the caller's own workspace, where ModeContext is the source of truth.
 */
import { useCallback, useEffect, useState } from "react";
import { getModeStatus, toggleMode, type SystemMode } from "@/lib/api/mode-toggle";

export function useTargetMode(targetUserId: string | null) {
  const [mode, setMode] = useState<SystemMode>("cloud");
  const [switching, setSwitching] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!targetUserId) return;
    let cancelled = false;
    setLoading(true);
    getModeStatus(targetUserId)
      .then((res) => {
        if (!cancelled) setMode(res.mode);
      })
      .catch(() => {
        /* leave the cloud default on a network error */
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [targetUserId]);

  const switchMode = useCallback(
    async (to: SystemMode): Promise<boolean> => {
      if (!targetUserId || to === mode || switching) return false;
      setSwitching(true);
      try {
        const res = await toggleMode(to, targetUserId);
        if (res.success) {
          setMode(res.mode);
          return true;
        }
        return false;
      } catch {
        return false;
      } finally {
        setSwitching(false);
      }
    },
    [targetUserId, mode, switching],
  );

  return { mode, switching, loading, switchMode };
}
