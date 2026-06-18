"use client";

import { useCallback, useEffect, useState } from "react";
import { getRawAudit, type RawAuditState } from "@/lib/api/get-raw-audit";

/**
 * The raw audit of one turn.
 *
 * The audit is the verbatim wire traffic of the turn's model calls: what went
 * out, what came back. It is fetched only when the reader asks for it, for two
 * reasons — it is large, and it ages out of the server's buffer, so a view
 * that is not showing it has nothing to gain by asking.
 *
 * Every refusal carries the backend's own wording ("disabled", "expired",
 * "wrong tenant"), so the caller renders what the server decided rather than
 * inventing a second table of reasons.
 */
export function useRawAudit(queryId: string, enabled = true) {
  const [state, setState] = useState<RawAuditState | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!queryId) return;
    setLoading(true);
    const result = await getRawAudit(queryId);
    setState(result);
    setLoading(false);
  }, [queryId]);

  useEffect(() => {
    if (!enabled) return;
    void load();
  }, [enabled, load]);

  return { loading, state, reload: load };
}
